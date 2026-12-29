const ReservationMetric = require('../models/ReservationMetric');

async function writeReservationMetric(metric) {
  try {
    // Separate from the inventory transaction by design: MongoDB does not permit writes
    // to time-series collections inside multi-document transactions.
    await ReservationMetric.create(metric);
  } catch (error) {
    // Analytics must never roll back or invalidate a reservation already committed in MongoDB.
    console.error('Reservation metric write failed:', error.message);
  }
}

module.exports = { writeReservationMetric };
