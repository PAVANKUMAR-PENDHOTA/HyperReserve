const crypto = require('crypto');
const Payment = require('../models/Payment');
const Reservation = require('../models/Reservation');
const ProcessedWebhook = require('../models/ProcessedWebhook');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const provider = require('../payments/provider');
const { confirmReservation } = require('./reservationService');
const { getRedlock } = require('../config/redis');

async function createPaymentIntent({ reservationId, user, idempotencyKey }) {
  if (!idempotencyKey || idempotencyKey.length < 12 || idempotencyKey.length > 128) throw new AppError(400, 'Idempotency Key Required', 'Send an Idempotency-Key header containing 12–128 characters.', 'IDEMPOTENCY_KEY_REQUIRED');
  const lockId = crypto.createHash('sha256').update(idempotencyKey).digest('hex');
  let lease;
  try { lease = await getRedlock().acquire([`hyperreserve:payment-idempotency:${lockId}`], 30000); }
  catch { throw new AppError(409, 'Payment Request In Progress', 'A request using this idempotency key is already being processed. Retry shortly.', 'IDEMPOTENCY_IN_PROGRESS'); }
  try {
    const existing = await Payment.findOne({ idempotencyKey });
    if (existing) {
      if (String(existing.userId) !== String(user._id) || String(existing.reservationId) !== String(reservationId)) throw new AppError(409, 'Idempotency Conflict', 'This key was already used for a different operation.', 'IDEMPOTENCY_CONFLICT');
      return existing;
    }
    const reservation = await Reservation.findById(reservationId);
    if (!reservation || String(reservation.userId) !== String(user._id)) throw new AppError(404, 'Reservation Not Found', 'Reservation not found for this customer.', 'RESERVATION_NOT_FOUND');
    if (reservation.status !== 'PENDING_PAYMENT' || reservation.expiresAt <= new Date()) throw new AppError(409, 'Reservation Not Payable', 'Only an active pending reservation can be paid.', 'RESERVATION_NOT_PAYABLE');
    const seats = await require('../models/Seat').find({ _id: { $in: reservation.seats } }).select('priceMinor');
    const amountMinor = seats.reduce((sum, seat) => sum + Number(seat.priceMinor || 0), 0);
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) throw new AppError(422, 'Invalid Reservation Amount', 'Seat priceMinor must be configured as a positive integer.', 'INVALID_PAYMENT_AMOUNT');
    const intent = await provider.createIntent({ amountMinor, currency: process.env.PAYMENT_CURRENCY || 'INR', idempotencyKey });
    return await Payment.create({ reservationId, userId: user._id, provider: intent.provider || process.env.PAYMENT_PROVIDER || 'mock', providerOrderId: intent.id, idempotencyKey, amountMinor, currency: intent.currency, status: intent.status, metadata: { checkoutUrl: intent.checkoutUrl, providerOrder: intent } });
  } finally {
    try { await lease.release(); } catch (error) { console.warn('Payment idempotency lock release warning:', error.message); }
  }
}
function verifyWebhookSignature(rawBody, signature, secret) {
  return provider.verifySignature(rawBody, signature, secret);
}

async function processPaymentWebhook({ rawBody, signature, eventId: headerEventId, io }) {
  const providerName = process.env.PAYMENT_PROVIDER || 'mock';
  const secret = providerName === 'razorpay' ? process.env.RAZORPAY_WEBHOOK_SECRET : process.env.PAYMENT_WEBHOOK_SECRET;
  if (!verifyWebhookSignature(rawBody, signature, secret)) throw new AppError(401, 'Invalid Webhook Signature', 'Webhook signature verification failed.', 'INVALID_WEBHOOK_SIGNATURE');
  let payload;
  try { payload = JSON.parse(rawBody.toString('utf8')); } catch { throw new AppError(400, 'Invalid Webhook Body', 'Webhook body must be valid JSON.', 'INVALID_WEBHOOK_BODY'); }
  const isRazorpay = providerName === 'razorpay';
  const eventId = headerEventId || payload.id || payload.event_id;
  const eventType = payload.event || payload.type;
  const entity = isRazorpay ? payload.payload?.payment?.entity : payload.data;
  const orderId = isRazorpay ? entity?.order_id : (entity?.orderId || entity?.paymentId);
  const paymentId = isRazorpay ? entity?.id : entity?.paymentId;
  if (!eventId || !eventType || (!orderId && !paymentId)) throw new AppError(400, 'Invalid Webhook Event', 'Webhook is missing its event id, type or payment reference.', 'INVALID_WEBHOOK_EVENT');
  try { await ProcessedWebhook.create({ provider: providerName, eventId: String(eventId), type: eventType, status: 'PROCESSING' }); }
  catch (error) {
    if (error.code === 11000) {
      const previous = await ProcessedWebhook.findOne({ provider: providerName, eventId: String(eventId) }).lean();
      if (previous?.status === 'DONE') return { received: true, duplicate: true };
      throw new AppError(409, 'Webhook Processing', 'This webhook event is already being processed. The provider should retry.', 'WEBHOOK_IN_PROGRESS');
    }
    throw error;
  }
  try {
    const payment = await Payment.findOne(orderId ? { providerOrderId: orderId } : { providerPaymentId: paymentId });
    if (!payment) throw new AppError(404, 'Payment Not Found', 'No payment matches this provider order/payment id.', 'PAYMENT_NOT_FOUND');
    if (isRazorpay && entity?.amount != null && Number(entity.amount) !== payment.amountMinor) throw new AppError(409, 'Payment Amount Mismatch', 'Provider payment amount does not match the server-calculated reservation total.', 'PAYMENT_AMOUNT_MISMATCH');
    if (isRazorpay && entity?.currency && String(entity.currency).toUpperCase() !== payment.currency) throw new AppError(409, 'Payment Currency Mismatch', 'Provider payment currency does not match the reservation currency.', 'PAYMENT_CURRENCY_MISMATCH');
    const succeeded = isRazorpay ? eventType === 'payment.captured' : eventType === 'payment.succeeded';
    const failed = isRazorpay ? eventType === 'payment.failed' : eventType === 'payment.failed';
    if (succeeded && payment.status !== 'SUCCEEDED') {
      if (isRazorpay && entity?.status !== 'captured' && eventType === 'payment.captured') throw new AppError(409, 'Payment Not Captured', 'Razorpay payment event is not captured.', 'PAYMENT_NOT_CAPTURED');
      const user = await User.findById(payment.userId).populate('roles');
      if (!user || !user.isActive) throw new AppError(403, 'Payment User Inactive', 'Cannot complete payment for an inactive user.', 'PAYMENT_USER_INACTIVE');
      await confirmReservation({ reservationId: payment.reservationId, user, io });
      payment.status = 'SUCCEEDED'; payment.providerPaymentId = paymentId || payment.providerPaymentId; payment.paidAt = new Date(); await payment.save();
    } else if (failed && payment.status !== 'SUCCEEDED') { payment.status = 'FAILED'; payment.providerPaymentId = paymentId || payment.providerPaymentId; await payment.save(); }
    await ProcessedWebhook.updateOne({ provider: providerName, eventId: String(eventId) }, { $set: { status: 'DONE' } });
    return { received: true, duplicate: false, paymentId: String(payment._id), status: payment.status };
  } catch (error) {
    await ProcessedWebhook.deleteOne({ provider: providerName, eventId: String(eventId) });
    throw error;
  }
}

async function getPaymentStatus({ paymentId, user }) {
  const payment = await Payment.findOne({ _id: paymentId, userId: user._id }).select('-metadata.providerOrder');
  if (!payment) throw new AppError(404, 'Payment Not Found', 'No payment exists for this customer.', 'PAYMENT_NOT_FOUND');
  return payment;
}

async function completeMockPayment({ paymentId, user, io }) {
  if (!['development', 'test'].includes(process.env.NODE_ENV) || (process.env.PAYMENT_PROVIDER || 'mock') !== 'mock') {
    throw new AppError(404, 'Not Found', 'Mock payment completion is disabled.', 'MOCK_PAYMENT_DISABLED');
  }
  const payment = await Payment.findOne({ _id: paymentId, userId: user._id });
  if (!payment) throw new AppError(404, 'Payment Not Found', 'No payment exists for this customer.', 'PAYMENT_NOT_FOUND');
  if (payment.status === 'SUCCEEDED') return { received: true, duplicate: true, paymentId: String(payment._id), status: payment.status };
  if (payment.provider !== 'mock' || payment.status !== 'PENDING') {
    throw new AppError(409, 'Mock Payment Not Available', 'Only a pending mock payment can be completed.', 'MOCK_PAYMENT_NOT_PENDING');
  }
  const payload = {
    id: `mock_event_${crypto.randomUUID()}`,
    event: 'payment.succeeded',
    data: { orderId: payment.providerOrderId, paymentId: `mock_payment_${payment._id}` }
  };
  const rawBody = Buffer.from(JSON.stringify(payload));
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret) throw new AppError(500, 'Payment Configuration Error', 'PAYMENT_WEBHOOK_SECRET is not configured.', 'PAYMENT_WEBHOOK_SECRET_MISSING');
  const signature = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return processPaymentWebhook({ rawBody, signature, eventId: payload.id, io });
}

async function verifyRazorpayCheckout({ body, user, io }) {
  if ((process.env.PAYMENT_PROVIDER || 'mock') !== 'razorpay') {
    throw new AppError(404, 'Not Found', 'Razorpay checkout verification is not enabled.', 'RAZORPAY_NOT_ENABLED');
  }
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: suppliedSignature } = body || {};
  if (!orderId || !paymentId || !suppliedSignature || !/^[a-f0-9]{64}$/i.test(String(suppliedSignature))) {
    throw new AppError(400, 'Invalid Checkout Verification', 'Razorpay order id, payment id and signature are required.', 'RAZORPAY_CHECKOUT_FIELDS_REQUIRED');
  }
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) throw new AppError(500, 'Payment Configuration Error', 'RAZORPAY_KEY_SECRET is not configured.', 'RAZORPAY_SECRET_MISSING');
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest();
  const supplied = Buffer.from(String(suppliedSignature), 'hex');
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(expected, supplied)) {
    throw new AppError(401, 'Invalid Checkout Signature', 'Razorpay checkout signature verification failed.', 'INVALID_RAZORPAY_CHECKOUT_SIGNATURE');
  }
  const payment = await Payment.findOne({ providerOrderId: orderId, userId: user._id });
  if (!payment || payment.provider !== 'razorpay') throw new AppError(404, 'Payment Not Found', 'No Razorpay payment order exists for this customer.', 'PAYMENT_NOT_FOUND');
  if (payment.status !== 'SUCCEEDED') {
    await confirmReservation({ reservationId: payment.reservationId, user, io });
    payment.status = 'SUCCEEDED';
    payment.providerPaymentId = paymentId;
    payment.paidAt = new Date();
    await payment.save();
  }
  return payment;
}

module.exports = { createPaymentIntent, processPaymentWebhook, verifyWebhookSignature, getPaymentStatus, completeMockPayment, verifyRazorpayCheckout };
