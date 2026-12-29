# HyperReserve Phase 2 — Payment, Concurrency, Operations & E2E

This upgrade extends the existing backend. Keep the original local MongoDB database and replica set; no Atlas is used.

## Important payment scope

Two provider modes are included:
- `PAYMENT_PROVIDER=mock`: deterministic local provider for integration tests. It does not collect real money.
- `PAYMENT_PROVIDER=razorpay`: creates Razorpay Orders using the official Node SDK and verifies `X-Razorpay-Signature` over the exact raw webhook body. Configure Razorpay keys and a webhook secret in `.env`. Register `POST https://YOUR_API/api/payments/webhook` for `payment.captured` and `payment.failed` events.

The customer payment intent endpoint is `POST /api/payments/reservations/:reservationId/intent` with `Authorization: Bearer <JWT>` and `Idempotency-Key: <12-128 chars>`. The response includes provider order details in `data.payment.metadata.providerOrder`. In Razorpay checkout, use `RAZORPAY_KEY_ID`, the returned order id, amount and currency. Verify the checkout result on your server; the signed webhook is the authoritative asynchronous completion signal. Never trust a browser success callback.

For mock webhook tests, sign the exact JSON bytes with HMAC-SHA256 using `PAYMENT_WEBHOOK_SECRET`, send header `X-HyperReserve-Signature: <hex>`, and payload `{ "id":"evt-unique", "type":"payment.succeeded", "data":{"paymentId":"mock_order_id"} }`. For Razorpay, use its native event shape and `X-Razorpay-Signature`.

Payment idempotency is enforced by a unique local `idempotencyKey`; webhook event IDs are unique per provider. Duplicate webhook events are acknowledged without repeating confirmation. Failed processing removes the event claim so the provider can retry. Payment confirmation transitions the reservation and seats through the existing MongoDB transaction path.

## Local prerequisites

1. MongoDB Community Server running locally as replica set `rs0`.
2. Redis running locally (`127.0.0.1:6379`).
3. Node.js 20+.
4. `.env` copied from `.env.example`, with a 32+ character JWT secret and webhook secret.

MongoDB Compass URI remains `mongodb://localhost:27017/hyperreserve`; application URI is `mongodb://localhost:27017/hyperreserve_test?replicaSet=rs0`.

## Install and run

```powershell
cd hyperreserve\server
Copy-Item .env.example .env
npm install
npm run seed:roles
npm run create:admin
npm run dev
```

## End-to-end testing (real MongoDB + Redis)

The E2E suite is intentionally not mocked. It creates disposable CUSTOMER users, one published event and one seat in your local `hyperreserve_test` database; then it runs simultaneous HTTP hold requests, verifies one winner, creates an idempotent payment intent, sends a signed webhook twice, and verifies the seat is SOLD exactly once.

**Run only against a dedicated local test database.** The test suite deletes its own prefixed users and test event data and flushes Redis DB 15 at teardown. Do not point it at production or a Redis database containing other application data.

```powershell
# Ensure MongoDB rs0 is PRIMARY and Redis is running first.
$env:NODE_ENV = "test"
$env:JWT_SECRET = "test-only-secret-change-this-32-characters-minimum"
$env:PAYMENT_WEBHOOK_SECRET = "test-webhook-secret-change-this-32chars"
$env:MONGO_URI = "mongodb://localhost:27017/hyperreserve_test?replicaSet=rs0"
$env:REDIS_URL = "redis://127.0.0.1:6379/15"
npm run test:e2e
```

Expected assertions:
- 12 concurrent customers competing for one seat produce exactly one `201` hold.
- Remaining attempts conflict (`409`) rather than oversell.
- Repeating the same payment idempotency key returns the same payment record.
- A valid signed payment webhook confirms the reservation and marks the seat `SOLD`.
- Replaying the same webhook event is acknowledged as a duplicate.
- An invalid webhook signature is rejected with `401`.

Run all unit/integration tests with `npm test`.

## Load test: many attempts for the same seat

Start the API and prepare a fresh published event with one AVAILABLE seat. Login as a CUSTOMER and set:

```powershell
$env:LOAD_TEST_URL = "http://localhost:5000"
$env:LOAD_TEST_TOKEN = "<customer-jwt>"
$env:LOAD_TEST_EVENT_ID = "<24-char-event-id>"
$env:LOAD_TEST_SEAT_ID = "<24-char-seat-id>"
$env:LOAD_TEST_CONNECTIONS = "100"
$env:LOAD_TEST_DURATION = "20"
npm run loadtest:seat
```

This is a contention test: all clients request the same seat. A valid result has exactly one successful hold for that seat. Later requests may return `409`; `429` means the configured rate limit is being exercised. Use a fresh seat/event for each run. Do not interpret throughput from a single developer laptop as production capacity.

## Redis quorum and multi-instance rehearsal

Single Redis is for local development. To run three independent Redis instances for a local Redlock quorum experiment:

```powershell
docker compose -f infra/redis/docker-compose.yml up -d
```

Set:

```env
REDIS_URL=redis://127.0.0.1:6379
REDLOCK_REDIS_URLS=redis://127.0.0.1:6379,redis://127.0.0.1:6380,redis://127.0.0.1:6381
```

For a two-API-instance + Nginx topology rehearsal (MongoDB remains on your host):

```powershell
docker compose -f infra/docker-compose.multi-instance.yml up --build
```

This Compose file is a topology demo, not a production Redis HA solution. It uses three standalone Redis containers, without TLS, ACLs, Sentinel, persistence policy, or independent failure domains. For production use managed/private Redis endpoints across three independent failure domains, TLS, ACLs, persistence, backups and alerting. Set `REDLOCK_REDIS_URLS` to those three endpoints. The API refuses production startup if fewer than three Redlock clients are configured. Redlock is not a substitute for the MongoDB conditional update/transaction; MongoDB remains the final inventory authority.

## Monitoring and operational endpoints

- `GET /health`: process/dependency status.
- `GET /ready`: readiness check for MongoDB and Redis; returns 503 if either is down.
- `GET /metrics`: Prometheus metrics, including Node.js process/runtime metrics.
- Every request returns `X-Request-Id`; structured JSON request logs include request id, method, path, status and duration.
- Redis-backed API rate limit defaults: 120 requests per IP per 60 seconds. Configure `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS`, and `RATE_LIMIT_FAIL_OPEN`.

Prometheus scrape example is in `infra/prometheus/prometheus.yml`. Restrict `/metrics` and health endpoints at the network layer in production; do not expose operational endpoints publicly without access controls.

## Security and deployment checklist

- Use a real Razorpay account's test keys before live keys; rotate secrets and keep them out of source control.
- Configure webhook endpoint over HTTPS and use the exact provider webhook secret. Do not parse/re-serialize the body before HMAC verification.
- Keep payment amount server-calculated from stored seat prices; never accept an amount from the browser.
- Configure a shared Redis rate-limit store and a Redlock quorum across independent failure domains.
- Use MongoDB replica-set majority write concern, authentication, TLS, backups and tested restore procedures.
- Run behind a trusted reverse proxy; set `TRUST_PROXY=true` only when the proxy sanitizes forwarded headers.
- Add provider reconciliation/refund workflows, alerting, dashboards, secrets management and disaster-recovery drills before real ticket sales.

## Files added

- `models/Payment.js`, `models/ProcessedWebhook.js`
- `payments/provider.js`
- `services/paymentService.js`, `controllers/paymentController.js`
- `routes/paymentRoutes.js`, `routes/paymentWebhookRoutes.js`
- `tests/e2e.test.js`
- `scripts/loadTest.js`
- `middlewares/rateLimit.js`
- `observability/metrics.js`, `observability/requestLogger.js`
- `infra/redis/docker-compose.yml`, `infra/docker-compose.multi-instance.yml`, `infra/nginx.conf`, `infra/prometheus/prometheus.yml`

On Windows PowerShell, after installing dependencies, you can run the same preflight checks and suite with:

```powershell
.\scripts\run-e2e.ps1
```

## Client support endpoints (added with React client)

The React checkout uses these authenticated endpoints in addition to the original payment intent route:

- `GET /api/payments/:paymentId`: returns the caller-owned payment status and excludes provider order metadata.
- `POST /api/payments/:paymentId/mock-complete`: development/test only, only when `PAYMENT_PROVIDER=mock`; creates a signed mock event and sends it through the same webhook verification/confirmation code path. It is disabled outside `NODE_ENV=development|test` and never charges money.
- `POST /api/payments/razorpay/verify`: validates Razorpay's browser checkout signature server-side using the Razorpay key secret, checks that the order belongs to the authenticated user, then confirms using the same reservation service. Provider webhooks remain enabled as the independent provider-to-server notification/reconciliation path.

Never expose Razorpay secrets or payment webhook secrets in Vite `VITE_*` variables. Only the public Razorpay key id may be supplied to the browser.
