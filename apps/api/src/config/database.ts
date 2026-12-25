import mongoose from 'mongoose';
import { env } from './environment';

// Objects such as { $ne: null } can never act as a query, even if one slipped past validation
mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', 'throw');

export async function connectDatabase(uri = env.MONGODB_URI): Promise<void> {
  // An address copied from Atlas names no database, and MongoDB would then use one called "test"
  const named = /^mongodb(?:\+srv)?:\/\/[^/]+\/[^?]/.test(uri);
  await mongoose.connect(uri, {
    ...(!named && { dbName: 'pixelvolt' }),
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 20,
  });
  // The unique index on email addresses is what stops two accounts with one address, so it has to exist first
  await Promise.all(Object.values(mongoose.models).map((m) => m.createIndexes()));
}
export const disconnectDatabase = (): Promise<void> => mongoose.disconnect();
export const databaseReady = (): boolean => mongoose.connection.readyState === 1;
