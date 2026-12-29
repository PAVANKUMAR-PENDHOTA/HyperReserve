require('./config/env');
const http = require('http');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const paymentRoutes = require('./routes/paymentRoutes');
const paymentWebhookRoutes = require('./routes/paymentWebhookRoutes');
const { apiLimiter } = require('./middlewares/rateLimit');
const { registerMetrics, metricsHandler } = require('./observability/metrics');
const requestLogger = require('./observability/requestLogger');
const env = require('./config/env');
const { connectDatabase } = require('./config/db');
const { redis, connectRedis, closeRedis } = require('./config/redis');
const { initializeExpiryQueue, closeExpiryQueue } = require('./queues/expiryQueue');
const { startExpiryWorker } = require('./workers/expiryWorker');
const { initializeSocket } = require('./config/socket');
const { startSeatChangeStream } = require('./services/changeStreamService');
const authRoutes = require('./routes/authRoutes');
const eventRoutes = require('./routes/eventRoutes');
const reservationRoutes = require('./routes/reservationRoutes');
const userRoutes = require('./routes/userRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
app.use(requestLogger);
app.use(cors({ origin: env.ALLOWED_ORIGIN.split(',').map((item) => item.trim()), credentials: true }));
// Webhooks must receive the exact raw bytes for HMAC signature verification.
app.use('/api/payments/webhook', paymentWebhookRoutes);
app.use(apiLimiter);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

app.get('/metrics', metricsHandler);
app.get('/ready', async (req, res) => {
  const mongoReady = require('mongoose').connection.readyState === 1;
  const redisReady = await redis.ping().then(() => true).catch(() => false);
  const ready = mongoReady && redisReady;
  res.status(ready ? 200 : 503).json({ ready, dependencies: { mongo: mongoReady ? 'up' : 'down', redis: redisReady ? 'up' : 'down' } });
});
app.get('/health', async (req, res) => {
  const redisStatus = await redis.ping().then(() => 'up').catch(() => 'down');
  res.json({ success: redisStatus === 'up', service: 'hyperreserve-api', mongo: require('mongoose').connection.readyState === 1 ? 'up' : 'down', redis: redisStatus });
});
app.use('/api/auth', authRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use(notFound);
app.use(errorHandler);

const httpServer = http.createServer(app);
let io;
let expiryWorker;
let seatChangeStream;

async function start() {
  await connectDatabase();
  await connectRedis();
  initializeExpiryQueue(redis);
  registerMetrics();
  io = initializeSocket(httpServer, env.ALLOWED_ORIGIN);
  app.set('io', io);
  expiryWorker = startExpiryWorker(redis, io);
  seatChangeStream = startSeatChangeStream(io);

  httpServer.listen(env.PORT, () => {
    console.log(`HyperReserve API listening on http://localhost:${env.PORT}`);
    console.log(`Socket.io ready; allowed origin(s): ${env.ALLOWED_ORIGIN}`);
  });
}

async function shutdown(signal) {
  console.log(`${signal} received; shutting down HyperReserve...`);
  try {
    if (seatChangeStream) await seatChangeStream.close();
    if (expiryWorker) await expiryWorker.close();
    await closeExpiryQueue();
    if (io) await new Promise((resolve) => io.close(resolve));
    else if (httpServer.listening) await new Promise((resolve) => httpServer.close(resolve));
    await closeRedis();
    await require('mongoose').disconnect();
  } catch (error) { console.error('Shutdown error:', error); }
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

if (require.main === module) {
  start().catch((error) => {
    console.error('HyperReserve startup failed:', error);
    process.exit(1);
  });
}

module.exports = { app, start };
