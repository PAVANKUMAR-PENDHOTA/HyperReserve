const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  seats: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Seat', required: true }],
  status: { type: String, enum: ['PENDING_PAYMENT', 'CONFIRMED', 'EXPIRED'], default: 'PENDING_PAYMENT', index: true },
  expiresAt: { type: Date, required: true, index: true },
  lockToken: { type: String, required: true, select: false },
  confirmedAt: { type: Date, default: null },
  releasedAt: { type: Date, default: null }
}, { timestamps: true });

reservationSchema.index({ status: 1, expiresAt: 1 });
reservationSchema.index({ userId: 1, createdAt: -1 });
module.exports = mongoose.model('Reservation', reservationSchema);
