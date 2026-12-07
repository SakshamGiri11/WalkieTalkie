import mongoose from 'mongoose';
import { env } from './env.js';

let isConnected = false;

/**
 * Connects to MongoDB if MONGODB_URI is provided.
 * MongoDB is strictly used for optional lightweight metadata (recent channel codes,
 * anonymous call duration metrics, optional user display profiles) — NEVER for active
 * rooms or in-call chat messages.
 */
export async function connectOptionalDatabase(): Promise<boolean> {
  if (!env.mongodbUri) {
    console.log('[db] MONGODB_URI not set — running purely in-memory (ephemeral mode).');
    return false;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    isConnected = true;
    console.log('[db] Connected to MongoDB for optional lightweight metadata.');
    return true;
  } catch (err) {
    isConnected = false;
    console.warn(
      '[db] Could not connect to MongoDB; continuing with in-memory mode:',
      err instanceof Error ? err.message : err,
    );
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (isConnected) {
    await mongoose.disconnect();
    isConnected = false;
  }
}

export function isDatabaseConnected(): boolean {
  return isConnected && mongoose.connection.readyState === 1;
}
