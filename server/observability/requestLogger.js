const crypto = require('crypto');
const { httpRequestsTotal, httpRequestDuration } = require('./metrics');
function requestLogger(req, res, next) {
  req.requestId = req.get('x-request-id') || crypto.randomUUID();
  res.set('X-Request-Id', req.requestId);
  const started = process.hrtime.bigint();
  res.on('finish', () => {
    const durationSeconds = Number(process.hrtime.bigint() - started) / 1e9;
    const route = req.route?.path ? `${req.baseUrl}${req.route.path}` : 'unmatched';
    const labels = { method: req.method, route, status: String(res.statusCode) };
    httpRequestsTotal.inc(labels);
    httpRequestDuration.observe(labels, durationSeconds);
    process.stdout.write(`${JSON.stringify({ level: 'info', message: 'http_request', requestId: req.requestId, method: req.method, path: req.originalUrl, status: res.statusCode, durationMs: Number((durationSeconds * 1000).toFixed(2)), ip: req.ip, timestamp: new Date().toISOString() })}\n`);
  });
  next();
}
module.exports = requestLogger;
