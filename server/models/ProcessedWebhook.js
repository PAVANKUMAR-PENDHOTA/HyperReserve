const mongoose = require('mongoose');
const schema = new mongoose.Schema({ provider: { type: String, required: true }, eventId: { type: String, required: true }, receivedAt: { type: Date, default: Date.now }, type: String, status: { type: String, enum: ['PROCESSING', 'DONE'], default: 'PROCESSING' } }, { timestamps: true });
schema.index({ provider: 1, eventId: 1 }, { unique: true });
module.exports = mongoose.model('ProcessedWebhook', schema);
