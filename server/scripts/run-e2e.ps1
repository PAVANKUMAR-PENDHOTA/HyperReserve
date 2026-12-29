$ErrorActionPreference = 'Stop'

Write-Host 'Checking local MongoDB replica set and Redis...' -ForegroundColor Cyan
if (-not (Get-Command mongosh -ErrorAction SilentlyContinue)) {
  throw 'mongosh was not found. Install MongoDB Shell and ensure it is on PATH.'
}
$mongoSet = mongosh 'mongodb://localhost:27017/admin' --quiet --eval 'db.hello().setName'
if ($LASTEXITCODE -ne 0 -or $mongoSet -notmatch 'rs0') {
  throw 'MongoDB is not reporting replica set rs0. Start mongod with replication.replSetName=rs0 and run rs.initiate() once.'
}
if (Get-Command redis-cli -ErrorAction SilentlyContinue) {
  $redisPing = redis-cli -h 127.0.0.1 -p 6379 -n 15 ping
  if ($redisPing -ne 'PONG') { throw 'Redis DB 15 did not respond with PONG.' }
} else {
  Write-Warning 'redis-cli not found; Redis connectivity will be checked by Jest.'
}

$env:NODE_ENV = 'test'
$env:MONGO_URI = 'mongodb://localhost:27017/hyperreserve_test?replicaSet=rs0'
$env:REDIS_URL = 'redis://127.0.0.1:6379/15'
$env:JWT_SECRET = 'test-only-secret-change-this-32-characters-minimum'
$env:PAYMENT_WEBHOOK_SECRET = 'test-webhook-secret-change-this-32chars'

Write-Host 'Running real MongoDB + Redis E2E suite against hyperreserve_test and Redis DB 15...' -ForegroundColor Yellow
npm run test:e2e
if ($LASTEXITCODE -ne 0) { throw 'E2E tests failed. Review the Jest output above.' }
Write-Host 'HyperReserve backend E2E tests passed.' -ForegroundColor Green
