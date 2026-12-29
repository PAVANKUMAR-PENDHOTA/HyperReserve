const Event = require('../models/Event');
const Reservation = require('../models/Reservation');
const Seat = require('../models/Seat');

async function overview(req, res) {
  const [eventCount, reservationCounts, seatCounts] = await Promise.all([
    Event.countDocuments({ status: { $ne: 'CANCELLED' } }),
    Reservation.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Seat.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
  ]);
  res.json({ success: true, data: {
    events: eventCount,
    reservations: Object.fromEntries(reservationCounts.map((item) => [item._id, item.count])),
    seats: Object.fromEntries(seatCounts.map((item) => [item._id, item.count]))
  } });
}

module.exports = { overview };
