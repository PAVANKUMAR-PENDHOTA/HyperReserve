const service = require('../services/paymentService');
async function createIntent(req, res) { const payment = await service.createPaymentIntent({ reservationId: req.params.reservationId, user: req.user, idempotencyKey: req.get('Idempotency-Key') }); res.status(201).json({ success: true, data: { payment } }); }
async function webhook(req, res) { const result = await service.processPaymentWebhook({ rawBody: req.body, signature: req.get(process.env.PAYMENT_PROVIDER === 'razorpay' ? 'X-Razorpay-Signature' : 'X-HyperReserve-Signature'), eventId: req.get('X-Razorpay-Event-Id'), io: req.app.get('io') }); res.json({ success: true, data: result }); }
async function status(req, res) { const payment = await service.getPaymentStatus({ paymentId: req.params.paymentId, user: req.user }); res.json({ success: true, data: { payment } }); }
async function mockComplete(req, res) { const result = await service.completeMockPayment({ paymentId: req.params.paymentId, user: req.user, io: req.app.get('io') }); res.json({ success: true, data: { result } }); }
async function verifyRazorpay(req, res) { const payment = await service.verifyRazorpayCheckout({ body: req.body, user: req.user, io: req.app.get('io') }); res.json({ success: true, data: { payment } }); }
module.exports = { createIntent, webhook, status, mockComplete, verifyRazorpay };
