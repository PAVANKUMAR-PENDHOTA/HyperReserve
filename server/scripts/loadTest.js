const autocannon = require('autocannon');
const baseUrl = process.env.LOAD_TEST_URL || 'http://localhost:5000';
const token = process.env.LOAD_TEST_TOKEN;
const eventId = process.env.LOAD_TEST_EVENT_ID;
const seatId = process.env.LOAD_TEST_SEAT_ID;
const connections = Number(process.env.LOAD_TEST_CONNECTIONS || 100);
const duration = Number(process.env.LOAD_TEST_DURATION || 20);
if (!token || !eventId || !seatId) {
  console.error('Set LOAD_TEST_TOKEN, LOAD_TEST_EVENT_ID and LOAD_TEST_SEAT_ID. Use a fresh AVAILABLE seat for every run.');
  process.exit(2);
}
const opts = {
  url: `${baseUrl}/api/reservations/hold`, connections, duration, method: 'POST',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify({ eventId, seatIds: [seatId], holdSeconds: 300 }),
  setupClient(client) { client.setHeaders({ authorization: `Bearer ${token}`, 'content-type': 'application/json' }); }
};
console.log(`Concurrent same-seat test: ${connections} connections for ONE seat, ${duration}s`);
autocannon(opts, (error, result) => {
  if (error) { console.error(error); process.exitCode = 1; return; }
  console.log(autocannon.printResult(result));
  console.log('\nInterpretation: expect exactly one HTTP 201 for the single seat; remaining attempts should be 409 (or 429 if rate-limited).');
  console.log(`Requests: ${result.requests.total}; non-2xx: ${result.non2xx || 0}; errors: ${result.errors || 0}`);
});
