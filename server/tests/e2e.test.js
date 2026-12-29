/** Real-service end-to-end tests. Requires local MongoDB rs0 + Redis; no mocks for persistence/locks. */
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/hyperreserve_test?replicaSet=rs0';
process.env.REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379/15';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-change-this-32-characters-minimum';
process.env.PAYMENT_WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET || 'test-webhook-secret-change-this-32chars';
const request = require('supertest');
const mongoose = require('mongoose');
const crypto = require('crypto');
const env = require('../config/env');
const { connectDatabase } = require('../config/db');
const { redis, connectRedis } = require('../config/redis');
const { initializeExpiryQueue, closeExpiryQueue } = require('../queues/expiryQueue');
const { app } = require('../server');
const Role = require('../models/Role');
const User = require('../models/User');
const Event = require('../models/Event');
const Seat = require('../models/Seat');
const Reservation = require('../models/Reservation');
const Payment = require('../models/Payment');
const ProcessedWebhook = require('../models/ProcessedWebhook');
const { signAccessToken } = require('../utils/jwt');

let role, users = [], event, seat, tokens = [];
beforeAll(async () => {
  if (!env.MONGO_URI.includes('hyperreserve_test')) throw new Error('E2E tests must use the local hyperreserve database.');
  await connectDatabase(); await connectRedis(); initializeExpiryQueue(redis);
  role = await Role.findOneAndUpdate({ name: 'CUSTOMER' }, { $set: { name: 'CUSTOMER', permissions: ['event:view','seat:view','reservation:create','reservation:confirm_own','reservation:view_own'] } }, { upsert: true, new: true });
  for (let i = 0; i < 12; i++) {
    const user = await User.createWithPassword({ name: `E2E Customer ${i}`, email: `e2e-${Date.now()}-${i}@hyperreserve.local`, password: 'E2E-Password-123!', roles: [role._id] });
    users.push(user); tokens.push(signAccessToken(user._id));
  }
  event = await Event.create({ name: 'E2E Flash Sale', venue: 'Local Test Venue', totalSeats: 1, createdBy: users[0]._id, status: 'PUBLISHED' });
  seat = await Seat.create({ eventId: event._id, seatNumber: 'A-1', priceMinor: 25000 });
  app.set('io', { to: () => ({ emit: () => {} }) });
}, 30000);
afterAll(async () => {
  if (event) { await Payment.deleteMany({ reservationId: { $in: await Reservation.find({ eventId: event._id }).distinct('_id') } }); await Reservation.deleteMany({ eventId: event._id }); await Seat.deleteMany({ eventId: event._id }); await Event.deleteOne({ _id: event._id }); }
  if (users.length) await User.deleteMany({ _id: { $in: users.map((u) => u._id) } });
  await ProcessedWebhook.deleteMany({ eventId: /^e2e-/ });
  await closeExpiryQueue(); await redis.flushdb(); await redis.quit(); await mongoose.disconnect();
}, 30000);

test('concurrent customers cannot oversell the same seat', async () => {
  const attempts = await Promise.all(tokens.map((token) => request(app).post('/api/reservations/hold').set('Authorization', `Bearer ${token}`).send({ eventId: String(event._id), seatIds: [String(seat._id)], holdSeconds: 120 })));
  const accepted = attempts.filter((r) => r.status === 201);
  expect(accepted).toHaveLength(1);
  expect(attempts.filter((r) => r.status === 409).length).toBeGreaterThanOrEqual(1);
  const dbSeat = await Seat.findById(seat._id);
  expect(dbSeat.status).toBe('LOCKED');
  expect(await Reservation.countDocuments({ eventId: event._id, status: 'PENDING_PAYMENT' })).toBe(1);
});

test('payment intent is idempotent and signed success webhook confirms once', async () => {
  const reservation = await Reservation.findOne({ eventId: event._id, status: 'PENDING_PAYMENT' }).select('+lockToken');
  expect(reservation).toBeTruthy();
  const token = tokens[users.findIndex((u) => String(u._id) === String(reservation.userId))];
  const idem = `e2e-idempotency-${Date.now()}`;
  const first = await request(app).post(`/api/payments/reservations/${reservation._id}/intent`).set('Authorization', `Bearer ${token}`).set('Idempotency-Key', idem);
  const second = await request(app).post(`/api/payments/reservations/${reservation._id}/intent`).set('Authorization', `Bearer ${token}`).set('Idempotency-Key', idem);
  expect(first.status).toBe(201); expect(second.status).toBe(201);
  expect(first.body.data.payment._id).toBe(second.body.data.payment._id);
  const payment = first.body.data.payment;
  const payload = { id: `e2e-${Date.now()}`, type: 'payment.succeeded', data: { orderId: payment.providerOrderId, paymentId: payment.providerOrderId } };
  const raw = Buffer.from(JSON.stringify(payload));
  const signature = crypto.createHmac('sha256', process.env.PAYMENT_WEBHOOK_SECRET).update(raw).digest('hex');
  const webhook = await request(app).post('/api/payments/webhook').set('Content-Type', 'application/json').set('X-HyperReserve-Signature', signature).send(raw);
  expect(webhook.status).toBe(200);
  const duplicate = await request(app).post('/api/payments/webhook').set('Content-Type', 'application/json').set('X-HyperReserve-Signature', signature).send(raw);
  expect(duplicate.status).toBe(200); expect(duplicate.body.data.duplicate).toBe(true);
  expect((await Reservation.findById(reservation._id)).status).toBe('CONFIRMED');
  expect((await Seat.findById(seat._id)).status).toBe('SOLD');
  expect((await Payment.findById(payment._id)).status).toBe('SUCCEEDED');
});

test('webhook rejects an invalid signature', async () => {
  const raw = Buffer.from(JSON.stringify({ id: 'e2e-invalid-signature', type: 'payment.failed', data: { paymentId: 'none' } }));
  const response = await request(app).post('/api/payments/webhook').set('Content-Type', 'application/json').set('X-HyperReserve-Signature', '0'.repeat(64)).send(raw);
  expect(response.status).toBe(401);
});
