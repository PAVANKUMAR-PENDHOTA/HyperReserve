const mongoose = require('mongoose');
const paymentSchema = new mongoose.Schema({
  reservationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  provider: { type: String, required: true, default: 'mock' },
  providerOrderId: { type: String, default: undefined },
  providerPaymentId: { type: String, default: undefined },
  idempotencyKey: { type: String, required: true, unique: true },
  amountMinor: { type: Number, required: true, min: 1 }, currency: { type: String, required: true, default: 'INR' },
  status: { type: String, enum: ['CREATED', 'PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED'], default: 'CREATED', index: true },
  paidAt: Date, metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });
paymentSchema.index({ providerOrderId: 1 }, { unique: true, sparse: true });
paymentSchema.index({ providerPaymentId: 1 }, { unique: true, sparse: true });
paymentSchema.index({ reservationId: 1, userId: 1 });
module.exports = mongoose.model('Payment', paymentSchema);
