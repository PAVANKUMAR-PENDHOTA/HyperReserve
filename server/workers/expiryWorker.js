const mongoose = require('mongoose');
const { Worker } = require('bullmq');
const { QUEUE_NAME, getExpiryQueue } = require('../queues/expiryQueue');
const Reservation = require('../models/Reservation');
const Seat = require('../models/Seat');
const { writeReservationMetric } = require('../services/metricService');
const { releaseSeats } = require('../services/redisSeatService');

async function expireOne(reservationId, io) {
  let released = null;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const reservation = await Reservation.findById(reservationId).session(session).select('+lockToken');
      if (!reservation || reservation.status !== 'PENDING_PAYMENT' || reservation.expiresAt > new Date()) return;

      const releasedSeats = await Seat.updateMany(
        { _id: { $in: reservation.seats }, eventId: reservation.eventId, lockedBy: reservation._id, status: 'LOCKED' },
        { $set: { status: 'AVAILABLE', lockedBy: null, lockedUntil: null }, $inc: { version: 1 } },
        { session }
      );
      if (releasedSeats.modifiedCount !== reservation.seats.length) {
        throw new Error(`Expiry invariant failed: reservation ${reservation._id} does not own every selected seat.`);
      }
      reservation.status = 'EXPIRED';
      await reservation.save({ session });
      released = {
        eventId: reservation.eventId,
        seatIds: reservation.seats.map(String),
        token: reservation.lockToken,
        userId: reservation.userId,
        seatCount: reservation.seats.length
      };
    }, { writeConcern: { w: 'majority' } });
  } finally { await session.endSession(); }

  if (released) {
    await writeReservationMetric({
      createdAt: new Date(),
      meta: { eventId: released.eventId, userId: released.userId, action: 'HOLD_EXPIRED' },
      reservationId,
      seatCount: released.seatCount
    });
    try { await releaseSeats({ eventId: released.eventId, seatIds: released.seatIds, token: released.token }); }
    catch (error) { console.error('Redis release during expiry failed; key TTL will clear it:', error); }
    io?.to(`event:${released.eventId}`).emit('seats:updated', { eventId: String(released.eventId), seatIds: released.seatIds, status: 'AVAILABLE' });
    io?.to(`user:${released.userId}`).emit('reservation:expired', { reservationId: String(reservationId) });
  }
  return Boolean(released);
}

async function reconcileExpired(queue) {
  const expired = await Reservation.find({ status: 'PENDING_PAYMENT', expiresAt: { $lte: new Date() } }).select('_id').sort({ expiresAt: 1 }).limit(1000).lean();
  for (const item of expired) {
    await queue.add('expire-reservation', { reservationId: String(item._id) }, { jobId: `expire-${item._id}` });
  }
}

function startExpiryWorker(redis, io) {
  const queue = getExpiryQueue();
  const worker = new Worker(QUEUE_NAME, async (job) => {
    if (job.name === 'expire-reservation') return expireOne(job.data.reservationId, io);
    if (job.name === 'reconcile-expired-reservations') return reconcileExpired(queue);
    return null;
  }, { connection: redis.duplicate({ maxRetriesPerRequest: null }), concurrency: 20 });

  worker.on('failed', (job, error) => console.error(`Expiry job ${job?.id} failed:`, error));
  worker.on('error', (error) => console.error('Expiry worker error:', error));
  queue.add('reconcile-expired-reservations', {}, { repeat: { every: 15000 }, jobId: 'hyperreserve-expiry-reconcile' }).catch((error) => {
    console.error('Could not register expiry reconciliation repeat job:', error);
  });
  return worker;
}

module.exports = { startExpiryWorker, expireOne };
