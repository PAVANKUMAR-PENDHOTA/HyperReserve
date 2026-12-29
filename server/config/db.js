const mongoose = require('mongoose');
const env = require('./env');

async function connectDatabase() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 50,
    minPoolSize: 5,
    autoIndex: env.NODE_ENV !== 'production'
  });

  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (env.REQUIRE_REPLICA_SET && !hello.setName) {
    await mongoose.disconnect();
    throw new Error('MongoDB is running as a standalone server. HyperReserve requires a replica set (rs0) for transactions and Change Streams.');
  }
  if (env.REQUIRE_REPLICA_SET && !hello.isWritablePrimary) {
    throw new Error('Connected MongoDB node is not the writable primary of its replica set.');
  }

  await ensureReservationMetricsTimeSeries();
  // Build the unique/compound indexes explicitly even when autoIndex is disabled in production.
  const indexModels = [
    require('../models/Role'),
    require('../models/User'),
    require('../models/Event'),
    require('../models/Seat'),
    require('../models/Reservation'),
    require('../models/Payment'),
    require('../models/ProcessedWebhook')
  ];
  await Promise.all(indexModels.map((model) => model.createIndexes()));
  console.log(`MongoDB connected: ${mongoose.connection.name}${hello.setName ? ` (replica set: ${hello.setName})` : ''}`);
  return mongoose.connection;
}

async function ensureReservationMetricsTimeSeries() {
  const db = mongoose.connection.db;
  const collectionName = 'reservation_metrics';
  const existing = await db.listCollections({ name: collectionName }).toArray();
  if (!existing.length) {
    try {
      await db.createCollection(collectionName, {
        timeseries: { timeField: 'createdAt', metaField: 'meta', granularity: 'seconds' },
        expireAfterSeconds: 60 * 60 * 24 * 365
      });
    } catch (error) {
      // Another application instance may have created it between list and create.
      if (error.codeName !== 'NamespaceExists') throw error;
    }
  } else if (!existing[0].options?.timeseries) {
    throw new Error('reservation_metrics already exists as a regular collection. Drop/rename it before startup so HyperReserve can create the required time-series collection.');
  }
}

module.exports = { connectDatabase };
