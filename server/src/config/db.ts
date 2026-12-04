import mongoose from 'mongoose';
import { logger } from '../common/logger.js';
import { env } from './env.js';

let listenersRegistered = false;
let connectionPromise: Promise<typeof mongoose> | null = null;

/**
 * Connect to MongoDB, reusing any active or in-flight connection across serverless invocations.
 */
export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!listenersRegistered) {
    listenersRegistered = true;
    mongoose.connection.on('connected', () => {
      logger.info('MongoDB connected');
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });

    mongoose.connection.on('error', (err) => {
      logger.error({ err }, 'MongoDB connection error');
    });
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
      })
      .finally(() => {
        connectionPromise = null;
      });
  }

  await connectionPromise;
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
