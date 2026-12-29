const mongoose = require('mongoose');

// The collection is created as a MongoDB time-series collection in config/db.js.
const metricSchema = new mongoose.Schema({
  createdAt: { type: Date, required: true, default: Date.now },
  meta: {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true }
  },
  reservationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', default: null },
  seatCount: { type: Number, default: 0 },
  latencyMs: { type: Number, default: null },
  details: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { versionKey: false, collection: 'reservation_metrics', strict: true });

module.exports = mongoose.model('ReservationMetric', metricSchema);
