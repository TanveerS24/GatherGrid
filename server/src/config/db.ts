import mongoose from 'mongoose';
import { logger } from '../common/logger.js';
import { env } from './env.js';

interface MongooseCache {
  listenersRegistered: boolean;
  connectionPromise: Promise<typeof mongoose> | null;
}

const globalForMongoose = globalThis as typeof globalThis & {
  __gathergridMongoose?: MongooseCache;
};

const cache: MongooseCache = (globalForMongoose.__gathergridMongoose ??= {
  listenersRegistered: false,
  connectionPromise: null,
});

/**
 * Connect to MongoDB, reusing any active or in-flight connection across serverless invocations.
 * Caches connection state on globalThis and never logs the actual MONGODB_URI.
 */
export async function connectDatabase(): Promise<void> {
  if (!env.MONGODB_URI) {
    logger.error({ stage: 'db_connect' }, 'MONGODB_URI is not configured');
    throw new Error('Database connection URI is not configured');
  }

  if (mongoose.connection.readyState === 1) {
    logger.debug({ stage: 'db_connect', status: 'reused' }, 'Reusing existing MongoDB connection');
    return;
  }

  if (!cache.listenersRegistered) {
    cache.listenersRegistered = true;
    mongoose.connection.on('connected', () => {
      logger.info({ stage: 'db_lifecycle', state: 'connected' }, 'MongoDB connected');
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn({ stage: 'db_lifecycle', state: 'disconnected' }, 'MongoDB disconnected');
    });

    mongoose.connection.on('error', (err) => {
      logger.error({ stage: 'db_lifecycle', state: 'error', err }, 'MongoDB connection error');
    });
  }

  if (!cache.connectionPromise) {
    logger.info({ stage: 'db_connect', status: 'connecting' }, 'Initializing MongoDB connection');
    cache.connectionPromise = mongoose
      .connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 10,
      })
      .finally(() => {
        cache.connectionPromise = null;
      });
  }

  await cache.connectionPromise;
}

/**
 * Gracefully close the MongoDB connection.
 */
export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  logger.info('MongoDB disconnected gracefully');
}

/**
 * Check if the database connection is ready.
 */
export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}
