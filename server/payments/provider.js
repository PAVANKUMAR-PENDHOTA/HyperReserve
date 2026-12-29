const crypto = require('crypto');
async function createIntent({ amountMinor, currency, idempotencyKey }) {
  const name = process.env.PAYMENT_PROVIDER || 'mock';
  if (name === 'razorpay') {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required for Razorpay.');
    const Razorpay = require('razorpay');
    const client = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
    const order = await client.orders.create({ amount: amountMinor, currency, receipt: idempotencyKey.slice(0, 40), notes: { idempotencyKey } });
    return { id: order.id, status: 'PENDING', checkoutUrl: null, amountMinor: order.amount, currency: order.currency, provider: name };
  }
  if (name !== 'mock') throw new Error(`Unsupported PAYMENT_PROVIDER: ${name}`);
  return { id: `mock_${crypto.createHash('sha256').update(idempotencyKey).digest('hex').slice(0, 24)}`, status: 'PENDING', checkoutUrl: null, amountMinor, currency, provider: name };
}
function verifySignature(rawBody, signature, secret) {
  if (!Buffer.isBuffer(rawBody) || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const supplied = String(signature).replace(/^sha256=/i, '').trim();
  if (!/^[a-f0-9]{64}$/i.test(supplied)) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(supplied, 'hex'));
}
module.exports = { createIntent, verifySignature };
