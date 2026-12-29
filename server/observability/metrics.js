const client = require('prom-client');
let registered = false;
const httpRequestsTotal = new client.Counter({ name: 'hyperreserve_http_requests_total', help: 'Total HTTP requests', labelNames: ['method', 'route', 'status'] });
const httpRequestDuration = new client.Histogram({ name: 'hyperreserve_http_request_duration_seconds', help: 'HTTP request duration in seconds', labelNames: ['method', 'route', 'status'], buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5] });
function registerMetrics() {
  if (registered) return;
  client.collectDefaultMetrics({ prefix: 'hyperreserve_' });
  registered = true;
}
async function metricsHandler(req, res) {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
}
module.exports = { registerMetrics, metricsHandler, register: client.register, httpRequestsTotal, httpRequestDuration };
