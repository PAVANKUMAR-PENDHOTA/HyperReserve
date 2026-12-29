const { createSeatHold, confirmReservation, releaseReservation, getMyReservations, getAllReservations } = require('../services/reservationService');

async function hold(req, res) {
  const reservation = await createSeatHold({ ...req.body, user: req.user, io: req.app.get('io') });
  res.status(201).json({ success: true, data: { reservation } });
}

async function confirm(req, res) {
  const reservation = await confirmReservation({ reservationId: req.params.id, user: req.user, io: req.app.get('io') });
  res.json({ success: true, data: { reservation } });
}

async function release(req, res) {
  const reservation = await releaseReservation({ reservationId: req.params.id, user: req.user, io: req.app.get('io') });
  res.json({ success: true, data: { reservation } });
}

async function mine(req, res) {
  const reservations = await getMyReservations(req.user._id);
  res.json({ success: true, data: { reservations } });
}

async function all(req, res) {
  const result = await getAllReservations({ limit: Number(req.query.limit || 100), page: Number(req.query.page || 1), status: req.query.status });
  res.json({ success: true, data: result });
}

module.exports = { hold, confirm, release, mine, all };
