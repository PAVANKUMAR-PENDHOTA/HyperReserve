const { Queue } = require('bullmq');

const QUEUE_NAME = 'hyperreserve-reservation-expiry';
let expiryQueue;

function initializeExpiryQueue(redis) {
  if (expiryQueue) return expiryQueue;
  expiryQueue = new Queue(QUEUE_NAME, {
    connection: redis.duplicate({ maxRetriesPerRequest: null }),
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: 1000,
      removeOnFail: 5000
    }
  });
  return expiryQueue;
}

function getExpiryQueue() {
  if (!expiryQueue) throw new Error('Expiry queue has not been initialized.');
  return expiryQueue;
}

async function closeExpiryQueue() {
  if (expiryQueue) await expiryQueue.close();
  expiryQueue = null;
}

module.exports = { QUEUE_NAME, initializeExpiryQueue, getExpiryQueue, closeExpiryQueue };
