const crypto = require('crypto');
const { verifyWebhookSignature } = require('../services/paymentService');
test('accepts the exact HMAC-SHA256 body signature', () => {
  const body = Buffer.from('{"id":"evt_1"}'); const secret = 'unit-test-secret';
  const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');
  expect(verifyWebhookSignature(body, signature, secret)).toBe(true);
  expect(verifyWebhookSignature(Buffer.from('{"id":"evt_2"}'), signature, secret)).toBe(false);
  expect(verifyWebhookSignature(body, 'bad', secret)).toBe(false);
});
