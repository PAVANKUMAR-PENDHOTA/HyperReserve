const mongoose = require('mongoose');
const Event = require('../models/Event');
const Seat = require('../models/Seat');
const Reservation = require('../models/Reservation');
const AppError = require('../utils/AppError');
const { hasPermission } = require('../middlewares/rbac');

async function createEvent(req, res) {
  const { seats, ...eventInput } = req.body;
  if (seats.length !== eventInput.totalSeats) {
    throw new AppError(400, 'Seat Count Mismatch', 'totalSeats must equal the number of seat records supplied.', 'EVENT_SEAT_COUNT_MISMATCH');
  }
  const session = await mongoose.startSession();
  let event;
  try {
    await session.withTransaction(async () => {
      [event] = await Event.create([{ ...eventInput, createdBy: req.user._id }], { session });
      await Seat.insertMany(seats.map((seat) => ({ ...seat, eventId: event._id })), { session, ordered: true });
    }, { writeConcern: { w: 'majority' } });
  } finally { await session.endSession(); }
  res.status(201).json({ success: true, data: { event } });
}

async function listEvents(req, res) {
  const filter = hasPermission(req.user, 'event:update') ? { status: { $ne: 'CANCELLED' } } : { status: 'PUBLISHED' };
  const events = await Event.find(filter).sort({ startsAt: 1, createdAt: -1 }).lean();
  res.json({ success: true, data: { events } });
}

async function getEvent(req, res) {
  const event = await Event.findById(req.params.id).lean();
  if (!event || (event.status !== 'PUBLISHED' && !hasPermission(req.user, 'event:update'))) throw new AppError(404, 'Event Not Found', 'The requested event does not exist.', 'EVENT_NOT_FOUND');
  const seats = await Seat.find({ eventId: event._id }).select('seatNumber section row column x y priceMinor status version').sort({ section: 1, row: 1, column: 1 }).lean();
  res.json({ success: true, data: { event, seats } });
}

async function updateEvent(req, res) {
  const event = await Event.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
  if (!event) throw new AppError(404, 'Event Not Found', 'The requested event does not exist.', 'EVENT_NOT_FOUND');
  res.json({ success: true, data: { event } });
}

async function deleteEvent(req, res) {
  const eventId = req.params.id;
  const activeReservation = await Reservation.exists({ eventId, status: { $in: ['PENDING_PAYMENT', 'CONFIRMED'] } });
  if (activeReservation) throw new AppError(409, 'Event Has Reservations', 'An event with pending or confirmed reservations cannot be deleted.', 'EVENT_HAS_RESERVATIONS');
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await Seat.deleteMany({ eventId }, { session });
      const deleted = await Event.findByIdAndDelete(eventId, { session });
      if (!deleted) throw new AppError(404, 'Event Not Found', 'The requested event does not exist.', 'EVENT_NOT_FOUND');
    });
  } finally { await session.endSession(); }
  res.json({ success: true, data: { deleted: true } });
}

async function getEventSeats(req, res) {
  const event = await Event.findById(req.params.id).select('status').lean();
  if (!event || (event.status !== 'PUBLISHED' && !hasPermission(req.user, 'event:update'))) throw new AppError(404, 'Event Not Found', 'The requested event is unavailable.', 'EVENT_NOT_FOUND');
  const seats = await Seat.find({ eventId: req.params.id }).select('seatNumber section row column x y priceMinor status version lockedUntil').lean();
  res.json({ success: true, data: { seats } });
}

module.exports = { createEvent, listEvents, getEvent, updateEvent, deleteEvent, getEventSeats };
