const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  venue: { type: String, required: true, trim: true, maxlength: 200 },
  totalSeats: { type: Number, required: true, min: 1, max: 100000 },
  svgMapConfig: { type: mongoose.Schema.Types.Mixed, default: {} },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['DRAFT', 'PUBLISHED', 'CANCELLED'], default: 'DRAFT', index: true },
  startsAt: { type: Date, default: null }
}, { timestamps: true });

eventSchema.index({ status: 1, startsAt: 1 });
module.exports = mongoose.model('Event', eventSchema);
