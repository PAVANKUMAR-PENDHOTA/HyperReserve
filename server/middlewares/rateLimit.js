const { redis } = require('../config/redis');
const AppError = require('../utils/AppError');
const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60000);
const MAX = Number(process.env.RATE_LIMIT_MAX || 120);
const script = `local n = redis.call('INCR', KEYS[1]); if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; local ttl = redis.call('PTTL', KEYS[1]); return {n, ttl}`;
async function apiLimiter(req, res, next) {
  try {
    const identity = req.user?._id ? `user:${req.user._id}` : `ip:${req.ip}`;
    const key = `hyperreserve:ratelimit:${identity}:${Math.floor(Date.now() / WINDOW_MS)}`;
    const [count, ttl] = await redis.eval(script, 1, key, WINDOW_MS);
    res.set('RateLimit-Limit', String(MAX)); res.set('RateLimit-Remaining', String(Math.max(0, MAX - count))); res.set('RateLimit-Reset', String(Math.ceil(ttl / 1000)));
    if (count > MAX) return next(new AppError(429, 'Too Many Requests', 'API rate limit exceeded. Retry after the current window.', 'RATE_LIMIT_EXCEEDED'));
    next();
  } catch (error) {
    if (process.env.RATE_LIMIT_FAIL_OPEN === 'true') return next();
    next(new AppError(503, 'Rate Limiter Unavailable', 'Request admission is temporarily unavailable.', 'RATE_LIMITER_UNAVAILABLE'));
  }
}
module.exports = { apiLimiter };
