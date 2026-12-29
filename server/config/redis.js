const Redis = require('ioredis');
const Redlock = require('redlock');
const env = require('./env');
const redisOptions = { lazyConnect: true, maxRetriesPerRequest: null, enableReadyCheck: true, retryStrategy(times) { return Math.min(times * 200, 3000); } };
const redis = new Redis(env.REDIS_URL, redisOptions);
let redlock;
let redlockClients = [];
async function connectRedis() {
  if (redis.status === 'wait') await redis.connect();
  await redis.ping();
  const urls = env.REDLOCK_REDIS_URLS.split(',').map((v) => v.trim()).filter(Boolean);
  // A single local Redis is suitable for development, not a production Redlock quorum.
  redlockClients = urls.length ? urls.map((url) => new Redis(url, redisOptions)) : [redis];
  for (const client of redlockClients) {
    if (client.status === 'wait') await client.connect();
    await client.ping();
  }
  if (process.env.NODE_ENV === 'production' && redlockClients.length < 3) throw new Error('Production requires at least 3 independent REDLOCK_REDIS_URLS for a Redlock quorum.');
  redlock = new Redlock(redlockClients, { driftFactor: 0.01, retryCount: 8, retryDelay: 100, retryJitter: 100, automaticExtensionThreshold: 500 });
  redlock.on('clientError', (error) => console.error('Redlock client error:', error));
  console.log(`Redis connected; Redlock clients: ${redlockClients.length}`);
  return { redis, redlock };
}
function getRedlock() { if (!redlock) throw new Error('Redlock has not been initialized.'); return redlock; }
async function closeRedis() { for (const client of redlockClients) if (client !== redis) await client.quit(); await redis.quit(); }
module.exports = { redis, connectRedis, getRedlock, closeRedis };
