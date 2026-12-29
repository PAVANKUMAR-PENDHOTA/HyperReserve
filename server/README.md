# HyperReserve — Backend

HyperReserve is a flash-sale seat inventory backend. This first backend slice includes database-backed RBAC, JWT authentication, Redis Lua seat locks, Redlock coordination, MongoDB transaction-backed seat holds/confirmation, BullMQ expiry, Socket.io, and MongoDB Change Streams.

## Important consistency model

Redis and MongoDB do **not** participate in one distributed ACID transaction. HyperReserve therefore uses a layered correctness strategy:

1. Redlock serializes competing application workers for the requested seat keys.
2. `lua/reserve_seat.lua` atomically checks and sets every Redis seat key using `SET NX EX`. It does not partially reserve a multi-seat request.
3. A MongoDB replica-set transaction changes every requested seat from `AVAILABLE` to `LOCKED` using a conditional `updateMany`. The operation succeeds only when `modifiedCount` equals the number of requested seats. MongoDB is the final source of truth; Redis cannot make an unavailable MongoDB seat reservable.
4. If the MongoDB transaction fails, the service deletes only Redis keys whose value matches the request's random lock token.
5. Hold expiry is handled by a delayed BullMQ job plus a recurring reconciliation sweep. The transaction releases seats and changes the reservation to `EXPIRED`; Redis token-matched locks are then removed. Redis TTL is an additional crash-safety backstop.
6. Confirmation transactionally changes all seats owned by the reservation to `SOLD` and marks the reservation `CONFIRMED`.
7. Reservation metrics are inserted into the time-series collection after the inventory transaction. MongoDB explicitly disallows writes to time-series collections inside transactions, so analytics writes must not be mixed into the ACID inventory transaction; metrics failures are logged and do not roll back a reservation.

This prevents overselling at the database layer even if Redis expires early, BullMQ is temporarily unavailable, or requests race. For a real paid checkout, integrate a payment provider and confirm only from a verified, idempotent payment webhook; the included confirm endpoint represents successful payment confirmation and does not charge money.

## Prerequisites

- Node.js 20 or later
- Local MongoDB Community Server with a single-node replica set named `rs0`
- Local Redis server compatible with Redis 6.2+ (Lua scripts and BullMQ required)
- MongoDB Compass is optional and can connect to `mongodb://localhost:27017/hyperreserve`
- No MongoDB Atlas and no Docker are used by this backend

## 1. Configure MongoDB as a local replica set (Windows)

Open the MongoDB configuration file (commonly `C:\Program Files\MongoDB\Server\<version>\bin\mongod.cfg`) and ensure the following sections exist. Merge them with your current config; do not duplicate YAML keys.

```yaml
storage:
  dbPath: C:\data\db

net:
  bindIp: 127.0.0.1
  port: 27017

replication:
  replSetName: rs0
```

Create the data folder in PowerShell if it does not exist:

```powershell
New-Item -ItemType Directory -Force C:\data\db
```

Restart the MongoDB Windows service (service name may vary):

```powershell
Get-Service *mongo*
Restart-Service MongoDB
```

Open `mongosh` and initiate the replica set once:

```javascript
rs.initiate({
  _id: "rs0",
  members: [{ _id: 0, host: "127.0.0.1:27017" }]
})
rs.status()
```

Wait until the member state is `PRIMARY`. If the service uses a different config file, update that actual file and restart the correct service. A replica set is mandatory: MongoDB transactions and Change Streams will not work against a standalone server.

Connect MongoDB Compass to:

```text
mongodb://localhost:27017/hyperreserve?replicaSet=rs0
```

The database name and local host remain `hyperreserve` and `localhost`; `replicaSet=rs0` tells the driver to use replica-set topology.

## 2. Start Redis locally

Start your installed Redis-compatible server so it listens at `127.0.0.1:6379`. Verify from PowerShell using `redis-cli ping` (expected `PONG`). If Redis is not installed on Windows, use a supported local Redis-compatible Windows service such as Memurai, or install Redis in WSL; keep it local. Do not point this project to a cloud Redis instance if you want the whole project local-only.

```bash To run Redis-cli
docker start redis82
docker exec -it redis82 redis-cli ping
docker logs redis82
docker run -d --name redis82 -p 6379:6379 redis:7-alpine
docker exec -it redis82 redis-cli ping
```

Expected response:

```text
PONG
```

The default connection is `redis://127.0.0.1:6379`. If Redis is exposed on another host/port, update `REDIS_URL` in `.env`.

## 3. Install and configure the backend

```powershell
cd hyperreserve\server
Copy-Item .env.example .env
notepad .env
npm install
```

Keep these values for the local setup:

```env
MONGO_URI=mongodb://localhost:27017/hyperreserve?replicaSet=rs0
REDIS_URL=redis://127.0.0.1:6379
PORT=5000
REQUIRE_REPLICA_SET=true
```

Replace `JWT_SECRET` with a unique random secret of at least 32 characters. Do not commit `.env`.

## 4. Seed roles and create the first administrator

```powershell
npm run seed:roles
```

Then set admin credentials in the current PowerShell session and create the admin. This script will refuse to overwrite an existing email.

```powershell
$env:ADMIN_NAME = "HyperReserve Admin"
$env:ADMIN_EMAIL = "admin@hyperreserve.local"
$secure = Read-Host "Enter a strong admin password (12+ characters)" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $env:ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr); npm run create:admin }
finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  Remove-Item Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
}
```

## 5. Run the API

```powershell
npm run dev
```

Expected startup logs include MongoDB connected with replica set `rs0`, Redis connected, and `HyperReserve API listening on http://localhost:5000`.

Health check:

```powershell
Invoke-RestMethod http://localhost:5000/health
```

## API summary

All protected routes require `Authorization: Bearer <JWT>`.

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register as CUSTOMER; role cannot be selected by the client |
| POST | `/api/auth/login` | Public | Login and receive JWT + roles + permissions |
| GET | `/api/auth/me` | Authenticated | Current account and effective permissions |
| POST | `/api/events` | `event:create` | Create event and its seat inventory in one MongoDB transaction |
| GET | `/api/events` | `event:view` | List events |
| GET | `/api/events/:id` | `event:view` | Event and seat map data |
| GET | `/api/events/:id/seats` | `seat:view` | Seat inventory |
| PUT | `/api/events/:id` | `event:update` | Update event metadata/map config |
| DELETE | `/api/events/:id` | `event:delete` | Delete only when no pending/confirmed reservations exist |
| POST | `/api/reservations/hold` | `reservation:create` | Atomic Redis lock + MongoDB transaction hold |
| POST | `/api/reservations/confirm/:id` | `reservation:confirm_own` or `reservation:confirm_any` | Confirm own reservation; ADMIN may confirm any reservation |
| POST | `/api/reservations/release/:id` | `reservation:release` | SUPPORT/ADMIN release a pending hold; confirmed reservations require a refund workflow |
| GET | `/api/reservations/my` | `reservation:view_own` | Current user's reservations |
| GET | `/api/reservations/all` | `reservation:view_all` | Paginated reservation list |
| GET | `/api/analytics` | `analytics:view` | Event, reservation, and seat counts |
| POST | `/api/users/assign-role` | `user:manage` | Assign an additional role (ADMIN only with seeded permissions) |

`SUPPORT` has `reservation:release` and can release pending holds through the dedicated release endpoint. A manual release transitions the reservation to `EXPIRED` and sets `releasedAt` (the reservation status enum remains exactly `PENDING_PAYMENT`, `CONFIRMED`, `EXPIRED`). Confirmed reservations cannot be released through this endpoint; refunds/cancellations must be a separate audited workflow.

## Permission matrix (exact permission list)

| Role | Permissions |
|---|---|
| ADMIN | All 14 permissions |
| EVENT_MANAGER | `event:create`, `event:update`, `event:view`, `seat:manage`, `seat:view`, `reservation:view_all`, `analytics:view` |
| CUSTOMER | `event:view`, `seat:view`, `reservation:create`, `reservation:confirm_own`, `reservation:view_own` |
| SUPPORT | `reservation:view_all`, `reservation:release`, `seat:view`, `analytics:view` |

The canonical permission list is exported from `models/Role.js`; the seed script uses it for ADMIN. Role definitions are upserted, so rerunning the seed script corrects changed permissions.

## Example request flow (PowerShell)

1. Login as admin:

```powershell
$login = Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/auth/login -ContentType "application/json" -Body (@{ email="admin@hyperreserve.local"; password="YOUR_ADMIN_PASSWORD" } | ConvertTo-Json)
$adminToken = $login.data.token
$headers = @{ Authorization = "Bearer $adminToken" }
```

2. Create a small event with two seats. The count must match the `seats` array length.

```powershell
$eventBody = @{
  name = "HyperReserve Demo Drop"
  venue = "Warangal Arena"
  totalSeats = 2
  status = "PUBLISHED"
  svgMapConfig = @{ viewBox = "0 0 600 300" }
  seats = @(
    @{ seatNumber="A1"; section="VIP"; row="A"; column=1; x=180; y=120 },
    @{ seatNumber="A2"; section="VIP"; row="A"; column=2; x=230; y=120 }
  )
} | ConvertTo-Json -Depth 8
$event = Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/events -Headers $headers -ContentType "application/json" -Body $eventBody
$event.data.event._id
```

3. Register a customer and login:

```powershell
$customerBody = @{ name="Demo Customer"; email="customer1@hyperreserve.local"; password="Customer-Password-123!" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/auth/register -ContentType "application/json" -Body $customerBody | Out-Null
$customerLogin = Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/auth/login -ContentType "application/json" -Body (@{ email="customer1@hyperreserve.local"; password="Customer-Password-123!" } | ConvertTo-Json)
$customerToken = $customerLogin.data.token
$customerHeaders = @{ Authorization = "Bearer $customerToken" }
```

4. Read seats, then hold the seat using its MongoDB `_id` (not the visible seat label):

```powershell
$eventId = $event.data.event._id
$seatList = Invoke-RestMethod -Uri "http://localhost:5000/api/events/$eventId/seats" -Headers $customerHeaders
$seatId = $seatList.data.seats[0]._id
$holdBody = @{ eventId=$eventId; seatIds=@($seatId); holdSeconds=120 } | ConvertTo-Json
$hold = Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/reservations/hold -Headers $customerHeaders -ContentType "application/json" -Body $holdBody
$reservationId = $hold.data.reservation._id
```

5. Confirm the hold:

```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:5000/api/reservations/confirm/$reservationId" -Headers $customerHeaders
```

To test contention, create a second customer and submit a hold for the same seat before the first hold expires. One request succeeds; the other receives HTTP `409`.

## Socket.io events

Authenticate the Socket.io handshake with `{ auth: { token } }`. After connection, emit `event:join` with an event id. The server emits `seat:changed`, `seats:updated`, `reservation:confirmed`, and `reservation:expired`. Change Streams publish MongoDB seat changes, so updates made by worker processes also reach connected clients.

## Tests and load check

```powershell
npm test
$env:LOAD_TEST_URL = "http://localhost:5000/health"
$env:LOAD_TEST_CONNECTIONS = "50"
$env:LOAD_TEST_DURATION = "15"
npm run loadtest
```

The included Jest suite tests the RBAC permission evaluator. Add integration tests with a real local replica set and Redis before treating this as release-ready. Autocannon's `/health` run is only a connectivity smoke/load check, not a meaningful reservation-capacity benchmark.

## Operational notes / remaining production work

- Run `npm run seed:roles` before user registration. Create the initial ADMIN using the bootstrap script; public registration always grants CUSTOMER and cannot assign privileged roles.
- This slice includes `reservation:release` as a SUPPORT permission but not the release endpoint yet.
- Payment gateway integration, webhook signature verification, idempotency-key persistence, rate limiting, distributed tracing, structured logs, audit-log retention policy, secrets management, and integration/load tests against the actual hold endpoint are required before a real ticket drop.
- Redis lock TTL is a cache-level lease, not the source of truth. MongoDB seat status + transaction conditional writes are the oversell safety boundary.
- A single Redis node is a development setup. Multi-node production Redis requires a deliberate Redlock deployment and failure model review.

## Phase 2: Payments, concurrency tests and operations

See [README_PHASE2.md](README_PHASE2.md) for Razorpay/mock payment configuration, signed webhook verification, payment idempotency, real MongoDB Replica Set + Redis end-to-end tests, same-seat Autocannon contention testing, distributed Redlock topology, rate limiting, Prometheus metrics and multi-instance deployment rehearsal.
