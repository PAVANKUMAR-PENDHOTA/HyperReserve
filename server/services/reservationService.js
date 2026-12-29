const mongoose = require('mongoose');
const crypto = require('crypto');
const env = require('../config/env');
const { getRedlock } = require('../config/redis');
const { reserveSeats: reserveRedisSeats, releaseSeats: releaseRedisSeats } = require('./redisSeatService');
const { getExpiryQueue } = require('../queues/expiryQueue');
const Event = require('../models/Event');
const Seat = require('../models/Seat');
const Reservation = require('../models/Reservation');
const { writeReservationMetric } = require('./metricService');
const AppError = require('../utils/AppError');
const { hasPermission } = require('../middlewares/rbac');

function uniqueSortedIds(ids) {
  const normalized = ids.map((id) => String(id));
  if (new Set(normalized).size !== normalized.length) {
    throw new AppError(400, 'Invalid Seat Selection', 'The same seat cannot appear more than once.', 'DUPLICATE_SEAT_ID');
  }
  return normalized.sort();
}

function redlockResources(eventId, seatIds) {
  return seatIds.map((seatId) => `hyperreserve:redlock:event:${eventId}:seat:${seatId}`).sort();
}

async function createSeatHold({ user, eventId, seatIds, holdSeconds = env.HOLD_TTL_SECONDS, io }) {
  if (seatIds.length > env.MAX_HOLD_SEATS) {
    throw new AppError(400, 'Too Many Seats', `A single reservation can hold at most ${env.MAX_HOLD_SEATS} seats.`, 'MAX_HOLD_SEATS_EXCEEDED');
  }

  const sortedIds = uniqueSortedIds(seatIds);
  const objectIds = sortedIds.map((id) => new mongoose.Types.ObjectId(id));
  const event = await Event.findById(eventId).select('_id status');
  if (!event || event.status !== 'PUBLISHED') throw new AppError(404, 'Event Not Found', 'The requested event is not published or is unavailable.', 'EVENT_NOT_FOUND');

  const reservationId = new mongoose.Types.ObjectId();
  const lockToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + holdSeconds * 1000);
  const resources = redlockResources(eventId, sortedIds);
  const redlock = getRedlock();
  let redlockLease;
  let committed = false;
  const startedAt = Date.now();

  try {
    redlockLease = await redlock.acquire(resources, env.REDLOCK_TTL_MS);
    await reserveRedisSeats({ eventId, seatIds: sortedIds, token: lockToken, ttlSeconds: holdSeconds });

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const update = await Seat.updateMany(
          { eventId, _id: { $in: objectIds }, status: 'AVAILABLE' },
          { $set: { status: 'LOCKED', lockedBy: reservationId, lockedUntil: expiresAt }, $inc: { version: 1 } },
          { session }
        );

        if (update.modifiedCount !== objectIds.length) {
          throw new AppError(409, 'Seat Unavailable', 'At least one selected seat is no longer available.', 'SEAT_MONGODB_CONFLICT');
        }

        await Reservation.create([{
          _id: reservationId,
          userId: user._id,
          eventId,
          seats: objectIds,
          status: 'PENDING_PAYMENT',
          expiresAt,
          lockToken
        }], { session });

      }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, readPreference: 'primary' });
      committed = true;
    } finally {
      await session.endSession();
    }

    // Time-series collections cannot be written inside MongoDB transactions. Metrics are
    // deliberately emitted after the inventory transaction and never gate a successful hold.
    void writeReservationMetric({
      createdAt: new Date(),
      meta: { eventId: event._id, userId: user._id, action: 'HOLD_CREATED' },
      reservationId,
      seatCount: objectIds.length,
      latencyMs: Date.now() - startedAt
    });

    // The queue is a delayed fast path. The recurring reconciliation job in expiryWorker
    // repairs missed enqueue attempts after a process crash or temporary Redis/BullMQ outage.
    try {
      await getExpiryQueue().add('expire-reservation', { reservationId: String(reservationId) }, {
        delay: Math.max(0, expiresAt.getTime() - Date.now()),
        jobId: `expire-${reservationId}`
      });
    } catch (queueError) {
      console.error('Could not enqueue reservation expiry; recovery sweep will retry:', queueError.message);
    }

    io?.to(`event:${eventId}`).emit('seats:updated', {
      eventId: String(eventId), seatIds: sortedIds, status: 'LOCKED', reservationId: String(reservationId), expiresAt
    });

    const reservation = await Reservation.findById(reservationId)
      .populate('eventId', 'name venue startsAt')
      .populate('seats', 'seatNumber section row column status')
      .lean();
    return reservation;
  } catch (error) {
    if (!committed) {
      // Always attempt token-scoped compensation, even if the Redis response was lost after
      // the Lua script executed. The compare-and-delete script cannot release another user's key.
      try { await releaseRedisSeats({ eventId, seatIds: sortedIds, token: lockToken }); }
      catch (releaseError) { console.error('Redis seat-lock compensation failed:', releaseError); }
    }
    throw error;
  } finally {
    if (redlockLease) {
      try { await redlockLease.release(); }
      catch (releaseError) { console.warn('Redlock lease release warning:', releaseError.message); }
    }
  }
}

async function confirmReservation({ reservationId, user, io }) {
  const initial = await Reservation.findById(reservationId).select('eventId seats');
  if (!initial) throw new AppError(404, 'Reservation Not Found', 'No reservation exists with that id.', 'RESERVATION_NOT_FOUND');

  const seatIds = initial.seats.map((id) => String(id)).sort();
  const resources = redlockResources(initial.eventId, seatIds);
  const redlockLease = await getRedlock().acquire(resources, env.REDLOCK_TTL_MS);
  let reservationResult;
  let expired = false;
  let lockToken;
  let metricToWrite = null;

  try {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const reservation = await Reservation.findById(reservationId).session(session).select('+lockToken');
        if (!reservation) throw new AppError(404, 'Reservation Not Found', 'No reservation exists with that id.', 'RESERVATION_NOT_FOUND');

        const isOwner = String(reservation.userId) === String(user._id);
        if (!isOwner && !hasPermission(user, 'reservation:confirm_any')) {
          throw new AppError(403, 'Forbidden', 'You may only confirm your own reservation.', 'RESERVATION_OWNER_REQUIRED');
        }

        if (reservation.status === 'CONFIRMED') {
          reservationResult = reservation.toObject();
          lockToken = reservation.lockToken;
          return; // Idempotent retry: do not sell or count the seats twice.
        }
        if (reservation.status !== 'PENDING_PAYMENT') {
          throw new AppError(409, 'Reservation Cannot Be Confirmed', `Reservation status is ${reservation.status}.`, 'RESERVATION_NOT_PENDING');
        }

        lockToken = reservation.lockToken;
        if (reservation.expiresAt <= new Date()) {
          const released = await Seat.updateMany(
            { _id: { $in: reservation.seats }, eventId: reservation.eventId, lockedBy: reservation._id, status: 'LOCKED' },
            { $set: { status: 'AVAILABLE', lockedBy: null, lockedUntil: null }, $inc: { version: 1 } },
            { session }
          );
          if (released.modifiedCount !== reservation.seats.length) {
            throw new AppError(409, 'Seat Lock Lost', 'The expired reservation no longer owns every selected seat.', 'RESERVATION_SEAT_LOCK_MISMATCH');
          }
          reservation.status = 'EXPIRED';
          await reservation.save({ session });
          metricToWrite = {
            createdAt: new Date(), meta: { eventId: reservation.eventId, userId: reservation.userId, action: 'HOLD_EXPIRED_ON_CONFIRM' },
            reservationId: reservation._id, seatCount: reservation.seats.length
          };
          expired = true;
          reservationResult = reservation.toObject();
          return;
        }

        const sold = await Seat.updateMany(
          { _id: { $in: reservation.seats }, eventId: reservation.eventId, lockedBy: reservation._id, status: 'LOCKED' },
          { $set: { status: 'SOLD', lockedBy: null, lockedUntil: null }, $inc: { version: 1 } },
          { session }
        );
        if (sold.modifiedCount !== reservation.seats.length) {
          throw new AppError(409, 'Seat Lock Lost', 'The reservation no longer owns every selected seat.', 'RESERVATION_SEAT_LOCK_MISMATCH');
        }

        reservation.status = 'CONFIRMED';
        reservation.confirmedAt = new Date();
        await reservation.save({ session });
        metricToWrite = {
          createdAt: new Date(), meta: { eventId: reservation.eventId, userId: reservation.userId, action: 'RESERVATION_CONFIRMED' },
          reservationId: reservation._id, seatCount: reservation.seats.length
        };
        reservationResult = reservation.toObject();
      }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, readPreference: 'primary' });
    } finally {
      await session.endSession();
    }
  } finally {
    try { await redlockLease.release(); }
    catch (releaseError) { console.warn('Redlock lease release warning:', releaseError.message); }
  }

  if (lockToken) {
    try { await releaseRedisSeats({ eventId: initial.eventId, seatIds, token: lockToken }); }
    catch (error) { console.error('Redis lock release after confirmation failed:', error); }
  }
  if (metricToWrite) await writeReservationMetric(metricToWrite);

  if (expired) {
    io?.to(`event:${initial.eventId}`).emit('seats:updated', { eventId: String(initial.eventId), seatIds, status: 'AVAILABLE' });
    io?.to(`user:${user._id}`).emit('reservation:expired', { reservationId: String(reservationId) });
    throw new AppError(410, 'Reservation Expired', 'The hold expired before confirmation. Please select the seats again.', 'RESERVATION_EXPIRED');
  }

  if (reservationResult?.status === 'CONFIRMED') {
    io?.to(`event:${initial.eventId}`).emit('seats:updated', { eventId: String(initial.eventId), seatIds, status: 'SOLD', reservationId: String(reservationId) });
    io?.to(`user:${String(reservationResult.userId || user._id)}`).emit('reservation:confirmed', { reservationId: String(reservationId) });
  }
  return reservationResult;
}

async function releaseReservation({ reservationId, user, io }) {
  const initial = await Reservation.findById(reservationId).select('eventId seats');
  if (!initial) throw new AppError(404, 'Reservation Not Found', 'No reservation exists with that id.', 'RESERVATION_NOT_FOUND');
  const seatIds = initial.seats.map((id) => String(id)).sort();
  const redlockLease = await getRedlock().acquire(redlockResources(initial.eventId, seatIds), env.REDLOCK_TTL_MS);
  let reservationResult;
  let lockToken;
  let metricToWrite = null;
  try {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const reservation = await Reservation.findById(reservationId).session(session).select('+lockToken');
        if (!reservation) throw new AppError(404, 'Reservation Not Found', 'No reservation exists with that id.', 'RESERVATION_NOT_FOUND');
        lockToken = reservation.lockToken;
        if (reservation.status === 'EXPIRED') {
          reservationResult = reservation.toObject();
          return;
        }
        if (reservation.status !== 'PENDING_PAYMENT') {
          throw new AppError(409, 'Reservation Cannot Be Released', 'Only pending holds can be manually released. Confirmed reservations require a separate refund/cancellation workflow.', 'RESERVATION_NOT_PENDING');
        }

        const released = await Seat.updateMany(
          { _id: { $in: reservation.seats }, eventId: reservation.eventId, lockedBy: reservation._id, status: 'LOCKED' },
          { $set: { status: 'AVAILABLE', lockedBy: null, lockedUntil: null }, $inc: { version: 1 } },
          { session }
        );
        if (released.modifiedCount !== reservation.seats.length) {
          throw new AppError(409, 'Seat Lock Lost', 'The reservation no longer owns every selected seat.', 'RESERVATION_SEAT_LOCK_MISMATCH');
        }
        reservation.status = 'EXPIRED';
        reservation.releasedAt = new Date();
        await reservation.save({ session });
        metricToWrite = {
          createdAt: new Date(),
          meta: { eventId: reservation.eventId, userId: reservation.userId, action: 'RESERVATION_RELEASED' },
          reservationId: reservation._id,
          seatCount: reservation.seats.length
        };
        reservationResult = reservation.toObject();
      }, { writeConcern: { w: 'majority' } });
    } finally { await session.endSession(); }
  } finally {
    try { await redlockLease.release(); }
    catch (error) { console.warn('Redlock lease release warning:', error.message); }
  }

  if (lockToken) {
    try { await releaseRedisSeats({ eventId: initial.eventId, seatIds, token: lockToken }); }
    catch (error) { console.error('Redis lock release after manual release failed:', error); }
  }
  if (metricToWrite) await writeReservationMetric(metricToWrite);
  if (metricToWrite) {
    io?.to(`event:${initial.eventId}`).emit('seats:updated', { eventId: String(initial.eventId), seatIds, status: 'AVAILABLE' });
    io?.to(`user:${String(reservationResult.userId)}`).emit('reservation:released', { reservationId: String(reservationId) });
  }
  return reservationResult;
}

async function getMyReservations(userId) {
  return Reservation.find({ userId }).sort({ createdAt: -1 }).populate('eventId', 'name venue startsAt').populate('seats', 'seatNumber section row').lean();
}

async function getAllReservations({ limit = 100, page = 1, status }) {
  const filter = status ? { status } : {};
  const [items, total] = await Promise.all([
    Reservation.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
      .populate('userId', 'name email').populate('eventId', 'name venue').populate('seats', 'seatNumber section row').lean(),
    Reservation.countDocuments(filter)
  ]);
  return { items, total, page, limit, pages: Math.ceil(total / limit) };
}

module.exports = { createSeatHold, confirmReservation, releaseReservation, getMyReservations, getAllReservations };
