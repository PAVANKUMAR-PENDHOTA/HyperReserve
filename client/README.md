# HyperReserve Client — React + Vite

Responsive role-aware client for the HyperReserve seat inventory backend. Built with React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, Zustand and Socket.io.

## 1. Prerequisites

- Node.js 20 or newer.
- HyperReserve backend running at `http://localhost:5000`.
- Local MongoDB replica set `rs0` and Redis running for the backend.
- Backend roles seeded with `npm run seed:roles`.

## 2. Install and start

Open a second VS Code terminal (keep the backend running in the first):

```powershell
cd hyperreserve\client
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

Client environment variables:

```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
VITE_RAZORPAY_KEY_ID=
VITE_MAX_HOLD_SEATS=8
```

`VITE_RAZORPAY_KEY_ID` is a publishable Razorpay key id. Never put `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, or `JWT_SECRET` in a Vite environment variable: Vite exposes `VITE_*` values to browsers.

## 3. Role-based screens

| Role | Client access |
|---|---|
| ADMIN | All screens, role assignment, event management and analytics |
| EVENT_MANAGER | Browse/view events, create events, view reservation operations and analytics |
| CUSTOMER | Browse events, select seats, create holds, pay and view own reservations |
| SUPPORT | Reservation desk, release pending holds, seat view and analytics |

Navigation and route guards use `permissions` returned by `/api/auth/login` and `/api/auth/me`. The backend remains authoritative: hiding a button is not a security boundary. Every API request is still checked by backend auth/RBAC middleware.

## 4. Test payment modes

### Local mock mode

Keep the backend `.env` values and make `HOLD_TTL_SECONDS` and `MAX_HOLD_SEATS` match the intended UI limits:

```env
NODE_ENV=development
PAYMENT_PROVIDER=mock
PAYMENT_WEBHOOK_SECRET=<random-secret-at-least-32-characters>
```

The client reads the provider returned in the server-created payment intent; backend `PAYMENT_PROVIDER` is the source of truth. The `VITE_MAX_HOLD_SEATS` value should match the backend `MAX_HOLD_SEATS` limit.

The customer checkout displays **Complete test payment**. That button calls the development/test-only authenticated backend route `POST /api/payments/:paymentId/mock-complete`. The route creates a correctly HMAC-signed mock webhook internally and then goes through the same webhook processor and reservation-confirmation path. It is disabled in production and when the configured provider is not `mock`. It does not collect money.

### Razorpay test mode

Backend `.env`:

```env
PAYMENT_PROVIDER=razorpay
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
```

Client `.env`:

```env
VITE_RAZORPAY_KEY_ID=rzp_test_...
```

Restart Vite after changing any `VITE_*` variable. Configure Razorpay webhooks to call `POST /api/payments/webhook` over HTTPS for `payment.captured` and `payment.failed`. Checkout callback signature is verified by the backend at `POST /api/payments/razorpay/verify`; the webhook remains the independent provider-to-server confirmation/reconciliation path. Use Razorpay test keys first.

## 5. Client test commands

```powershell
npm test
npm run typecheck
npm run build
npm run e2e
```

- Vitest + Testing Library: permission hooks, route guards and SVG seat-map interaction/disabled states.
- Playwright: responsive login page, anonymous-route protection and customer registration affordances.
- An optional live booking E2E drives a real customer login, available seat hold and mock payment against your local backend.
- The Playwright browser suite starts Vite automatically. Install Chromium once with `npx playwright install chromium`; start the backend separately for authenticated booking tests.

To enable the live booking flow, start the backend in development with `PAYMENT_PROVIDER=mock`, prepare a published event with at least one AVAILABLE seat, and set these PowerShell variables before `npm run e2e`:

```powershell
$env:E2E_CUSTOMER_EMAIL = "customer@hyperreserve.local"
$env:E2E_CUSTOMER_PASSWORD = "your-customer-password"
$env:E2E_EVENT_ID = "24-character-event-object-id"
$env:E2E_PAYMENT_PROVIDER = "mock"
npm run e2e
```

The booking E2E is skipped when these variables are absent. Use a disposable test event/customer; it will create a real reservation and mark the chosen seat SOLD in your local development database.

## 6. Full manual UI end-to-end run

1. Start MongoDB as a replica set and start Redis.
2. Start backend and run `npm run seed:roles` once.
3. Create the initial ADMIN with the server's `npm run create:admin` script.
4. Start the client. Register a new customer through `/register`.
5. In a second browser session, sign in as ADMIN. Obtain the customer ObjectId from MongoDB Compass (`hyperreserve.users`) and assign `CUSTOMER` if necessary.
6. Register another user for event management. As ADMIN, assign `EVENT_MANAGER` to that user's ObjectId.
7. Sign in as EVENT_MANAGER. Open **Create event**, create a published event, and configure rows, columns and price. The form creates the seat array required by the backend validator.
8. Sign in as CUSTOMER, browse the published event, open its seat map and select available seats. Confirm green/selected/amber/red states.
9. Click **Hold seats & continue**. The server uses Redlock, Redis Lua and a MongoDB transaction. Complete the local mock payment. The reservation should move to `CONFIRMED` and the seats to `SOLD`.
10. Open the same event in another customer browser session. The Socket.io feed and MongoDB Change Stream events should update seat availability. Try selecting the sold seats; the UI must reject the selection.
11. Assign `SUPPORT` to another existing account. Sign in as SUPPORT, open **Reservation desk**, and release only pending reservations. Confirm that confirmed reservations have no release action.
12. Sign in as CUSTOMER and open **My reservations**. Verify that the confirmed record is visible.

For actual concurrency, use the backend E2E and Autocannon scripts in `server/README_PHASE2.md`; two browser tabs alone are not a sufficient load test.

## 7. API contract used by this client

- `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`
- `GET /api/events`, `GET /api/events/:id`, `POST /api/events`
- `POST /api/reservations/hold`, `GET /api/reservations/my`, `GET /api/reservations/all`, `POST /api/reservations/release/:id`
- `POST /api/payments/reservations/:reservationId/intent`
- `GET /api/payments/:paymentId` (payment-status endpoint added for client recovery/status UI)
- `POST /api/payments/:paymentId/mock-complete` (development/test only)
- `POST /api/payments/razorpay/verify` (server-side checkout signature verification)
- `POST /api/users/assign-role`, `GET /api/analytics`
- Socket.io event join: `event:join`; seat updates: `seats:updated` and `seat:changed`.

## 8. Design and failure behavior

- Seat availability is never optimistically committed by the browser. Selection highlights are immediate, but a seat changes to HELD only after the API confirms the inventory transaction. This is intentional: false optimistic availability is dangerous in a flash sale.
- If realtime disconnects, the page shows a reconnecting/offline state and refetches on focus; the backend decides whether the hold succeeds.
- A seat that becomes `LOCKED` or `SOLD` is removed from local selection after the server update arrives.
- Payment intent retry reuses the same idempotency key for the same reservation.
- A successful checkout callback is sent to the server for signature verification. Browser state alone never marks a reservation paid.
- The API token is kept in `sessionStorage` through Zustand persistence and is cleared on authenticated `401`; use HTTPS, CSP and a short-lived token policy in production.
- Mobile navigation collapses to a drawer; the SVG seat map scrolls horizontally instead of shrinking seat targets below usable size.

## 9. Known boundaries

This is a production-oriented project foundation, not a claim that every real-world edge case has been certified. The client intentionally does not display payment success until the backend confirms it. Users should check **My reservations** if a provider closes unexpectedly after payment. Provider refunds, settlement reconciliation, browser cross-device recovery of an in-progress hold, and formal accessibility audits remain separate production work.
