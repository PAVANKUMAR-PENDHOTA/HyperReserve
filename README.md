# HyperReserve — Flash-Sale & Seat Inventory Reservation Platform

HyperReserve is a local-first MERN platform for flash-sale event inventory. Its central correctness rule is that the browser never decides seat ownership: Redis Lua/Redlock provides fast admission and MongoDB conditional writes inside replica-set transactions are the final oversell guard.

## Project layout

```text
hyperreserve/
├── server/     # Express API, MongoDB models, Redis/Lua, payment, workers and tests
└── client/     # React 18 + Vite + TypeScript + Tailwind responsive admin/customer UI
```

## Local infrastructure

- MongoDB Community Server only. Use MongoDB Compass locally; no Atlas.
- Database: `hyperreserve`
- MongoDB URI: `mongodb://localhost:27017/hyperreserve?replicaSet=rs0`
- Redis: `127.0.0.1:6379`
- Node.js: 20+

Configure MongoDB as a replica set named `rs0` and run `rs.initiate()` once. The backend requires replica-set transactions for reservation holds and confirmation. Run Redis locally (or use the compose topology under `server/infra` for multi-instance rehearsal).

## Start in two terminals

### Terminal 1 — backend

```powershell
cd hyperreserve\server
Copy-Item .env.example .env
# Edit .env: JWT_SECRET (32+ chars), PAYMENT_WEBHOOK_SECRET (32+ chars), local MongoDB and Redis settings.
npm install
npm run seed:roles
npm run create:admin
npm run dev
```

`create:admin` reads its initial admin details from environment variables; see `server/README.md` for the secure PowerShell commands. Keep the actual credentials out of source control.

### Terminal 2 — frontend

```powershell
cd hyperreserve\client
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. The API defaults to `http://localhost:5000`.

## End-to-end workflow

1. Create the initial ADMIN account from the backend script.
2. Register an ordinary user through the client. Registration intentionally creates CUSTOMER only.
3. As ADMIN, assign EVENT_MANAGER to another pre-registered user's ObjectId from MongoDB Compass.
4. As EVENT_MANAGER, create and publish an event. The client generates the seat records required by backend validation.
5. As CUSTOMER, select available seats, create a temporary hold and complete mock payment (development only) or Razorpay test payment.
6. Confirm the payment makes the reservation `CONFIRMED` and seats `SOLD`.
7. Assign SUPPORT to another existing account. Use the reservation desk to inspect and release pending holds.
8. Use two customer sessions to verify real-time seat updates. Use the backend integration/load tests for real concurrency testing.

## Test commands

Backend (requires real local MongoDB replica set + Redis):

```powershell
cd hyperreserve\server
npm test
npm run test:e2e
npm run loadtest:seat
```

Frontend:

```powershell
cd hyperreserve\client
npm test
npm run typecheck
npm run build
npm run e2e
```

For full instructions, failure cases, payment setup, and expected behavior, read:

- `server/README_PHASE2.md`
- `client/README.md`
- `client/TESTING_GUIDE.md`

## Production limitations

This project is production-oriented but not production-certified. Before a real flash sale, execute the real MongoDB/Redis integration suite and contention benchmarks, use Razorpay test mode and webhook verification, then test production Redis quorum across independent failure domains. A formal security review, payment reconciliation/refund workflows, backups/restore drills, monitoring alerts and load tests at the expected traffic profile remain necessary.
