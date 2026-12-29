const mongoose = require('mongoose');

const seatSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  seatNumber: { type: String, required: true, trim: true },
  priceMinor: { type: Number, required: true, min: 1, default: 100 },
  section: { type: String, trim: true, default: 'GENERAL' },
  row: { type: String, trim: true, default: '' },
  column: { type: Number, default: null },
  x: { type: Number, default: null },
  y: { type: Number, default: null },
  status: { type: String, enum: ['AVAILABLE', 'LOCKED', 'SOLD'], default: 'AVAILABLE', index: true },
  lockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', default: null, index: true },
  lockedUntil: { type: Date, default: null },
  version: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

seatSchema.index({ eventId: 1, seatNumber: 1 }, { unique: true });
seatSchema.index({ eventId: 1, status: 1 });
seatSchema.index({ lockedUntil: 1 }, { partialFilterExpression: { status: 'LOCKED' } });
module.exports = mongoose.model('Seat', seatSchema);
