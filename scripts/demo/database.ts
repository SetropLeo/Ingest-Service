import mongoose from 'mongoose';
import { type StoredEvent } from './verification.ts';

/** How many events are in each status. */
export interface StatusCounts {
  pending: number;
  processing: number;
  processed: number;
  failed: number;
}

/** Reads the database the instances write to. It never writes. */
export interface DemoDatabase {
  countByStatus(): Promise<StatusCounts>;
  readEvents(): Promise<StoredEvent[]>;
  close(): Promise<void>;
}

/**
 * Connects to the database of the demo.
 *
 * @param url - MongoDB connection string, with the database name.
 * @throws When MongoDB does not answer.
 */
export async function connectDatabase(url: string): Promise<DemoDatabase> {
  const connection = await mongoose
    .createConnection(url, { serverSelectionTimeoutMS: 5000 })
    .asPromise();
  const events = connection.collection<StoredEvent>('events');

  return {
    countByStatus: async () => {
      const groups = await events
        .aggregate<{ _id: string; total: number }>([
          { $group: { _id: '$status', total: { $sum: 1 } } },
        ])
        .toArray();
      const counts = { pending: 0, processing: 0, processed: 0, failed: 0 };

      for (const group of groups) {
        counts[group._id as keyof StatusCounts] = group.total;
      }
      return counts;
    },
    readEvents: () => events.find({}).toArray() as Promise<StoredEvent[]>,
    close: () => connection.close(),
  };
}
