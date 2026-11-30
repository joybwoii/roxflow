import mongoose from 'mongoose';
import { env } from './env';

export async function connectDatabase(uri?: string): Promise<void> {
  const targetUri = uri || env.mongodbUri;
  if (mongoose.connection.readyState === 1) return;

  await mongoose.connect(targetUri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
