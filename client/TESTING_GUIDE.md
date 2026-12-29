# HyperReserve Client — Test & Acceptance Guide

Use a dedicated local development database and test credentials. Do not run destructive tests against live inventory.

## A. Static and component verification

From `hyperreserve/client`:

```powershell
npm install
npm test
npm run typecheck
npm run build
```

Expected:
- VenueMap renders empty, available, locked, sold and selected states.
- Only AVAILABLE seats respond to mouse/keyboard selection.
- ProtectedRoute sends anonymous sessions to `/login` and insufficient permissions to `/403`.
- Permission hooks deny by default and grant only the permissions present in the authenticated user's session.
- Production build completes without TypeScript errors.

## B. Browser smoke tests

Install the browser once:

```powershell
npx playwright install chromium
npm run e2e
```

Expected tests:
- Login form fields are visible at a 390px viewport without horizontal page overflow.
- Anonymous `/dashboard` navigation redirects to `/login`.
- Registration explains that public signup creates CUSTOMER, not elevated roles.
- Live customer booking test is skipped unless its required environment variables are set.

## C. Live backend booking test

Start a real local MongoDB replica set and Redis. Start backend and client in separate terminals. Keep backend `.env` at `NODE_ENV=development` and `PAYMENT_PROVIDER=mock`; ensure `PAYMENT_WEBHOOK_SECRET` is configured. Register a CUSTOMER and create a published event with at least one AVAILABLE seat. Set in PowerShell:

```powershell
$env:E2E_CUSTOMER_EMAIL = "customer@hyperreserve.local"
$env:E2E_CUSTOMER_PASSWORD = "your-customer-password"
$env:E2E_EVENT_ID = "24-character-event-object-id"
$env:E2E_PAYMENT_PROVIDER = "mock"
```

Run from `client`:

```powershell
npm run e2e
```

The live browser test signs in, opens the event, selects one available seat, creates a hold, creates a payment intent, invokes the development-only mock payment endpoint and verifies the confirmed UI state. It modifies your local test inventory: the selected seat ends in SOLD. Use a disposable event/seat.

## D. Manual role acceptance matrix

| Test account | Action | Expected |
|---|---|---|
| Anonymous | Open `/dashboard` | Redirect to login |
| CUSTOMER | Open published event | Can select AVAILABLE seats only |
| CUSTOMER | Hold already LOCKED/SOLD seat | Server rejects; map refreshes; selection removed |
| CUSTOMER | Complete mock payment | Reservation CONFIRMED, seat SOLD |
| CUSTOMER | Open `/admin` | 403 page |
| EVENT_MANAGER | Create published event | Event and exact seat count are saved |
| EVENT_MANAGER | Open reservation desk | Can view records; cannot release |
| SUPPORT | Open reservation desk | Can view records and release pending hold |
| SUPPORT | Open admin panel | 403 page |
| ADMIN | Assign role to existing user | Role is assigned; a fresh `/auth/me` resolves new permissions |
| ADMIN | Browse analytics | Counts load from `/api/analytics` |

## E. Realtime test with two browser sessions

1. Sign in as CUSTOMER A in browser window 1 and CUSTOMER B in browser window 2.
2. Open the same published event in both windows.
3. In window 1, hold a seat and wait for the seat status update.
4. Window 2 must change that seat to LOCKED and remove it from any local selection.
5. Complete payment in window 1. Window 2 must update that seat to SOLD.
6. Disconnect Redis or stop the API in a local test environment. The live status must show reconnect/offline behavior; no disconnected UI may claim a reservation succeeded.

## F. Failure and edge-case checks

- Try registering with a password shorter than 12 characters; browser validation must stop submission and backend Joi validation remains authoritative.
- Try holding zero seats, duplicate IDs, too many seats or an invalid event id using the API suite; backend validation must reject them.
- Select the maximum allowed seats, then try one more; client must display a limit message and not add another seat.
- Simulate one seat becoming LOCKED/SOLD through another session; a previously selected seat must be pruned.
- Stop backend; event list and reservation screens should show a recoverable error with Retry, not a blank page.
- Stop Redis; backend readiness should fail. The frontend must not report a successful hold.
- Let a hold expire; payment creation or confirmation must be rejected after expiration and the expiry worker should return seats to AVAILABLE.
- Use an invalid/expired JWT; API 401 clears the session and redirects to login.
- Use a valid CUSTOMER token against admin API; backend 403 must remain in force even if a request is made outside the UI.
- Set Razorpay client mode without a public key; checkout must display a configuration error and must not claim payment success.

## G. Mobile acceptance

Test at 320px, 375px, 390px, 768px and 1024px widths:

- No page-level horizontal overflow on login, dashboard, browse events, event details and reservations.
- Navigation becomes a drawer below 900px; tapping a link closes it.
- Seat map scrolls inside its own container on narrow screens, preserving usable seat targets.
- Checkout summary stacks beneath the map on phone sizes.
- Reservation support tables scroll horizontally inside the table wrapper rather than stretching the whole page.
- Touch selection and keyboard selection both work for AVAILABLE seat controls.

## H. What these tests do not prove

A green local browser suite does not prove production flash-sale capacity or external payment settlement. Run backend same-seat concurrency E2E and Autocannon contention tests separately. Use Razorpay test-mode webhooks, test duplicate/out-of-order webhook deliveries, and run load tests against the intended multi-instance topology before any real drop.
