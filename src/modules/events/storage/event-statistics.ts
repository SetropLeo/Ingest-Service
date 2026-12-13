import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  Event,
  ONE_BUSY_EVENT_PER_PATIENT_INDEX,
  PENDING_BY_ARRIVAL_INDEX,
  PROCESSING_BY_LEASE_EXPIRY_INDEX,
} from './event.schema.js';

/** How many events are in each state that needs attention. */
export interface QueueCounts {
  pending: number;
  processing: number;
  failed: number;
  /** When the oldest pending event arrived, or `null` when none is pending. */
  oldestPendingReceivedAt: Date | null;
}

/** Reads the state of the queue. */
@Injectable()
export class EventStatistics {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

  /**
   * Counts the pending, processing and failed events and finds the arrival of
   * the oldest pending one. Processed events are not counted: there are more
   * of them every day, and counting them would take longer than the database
   * allows. Each query reads one small index, chosen with a hint because
   * MongoDB would otherwise read every event.
   *
   * @throws When MongoDB does not answer.
   */
  async readQueue(): Promise<QueueCounts> {
    const [pending, processing, failed, oldestPending] = await Promise.all([
      this.count('pending', PENDING_BY_ARRIVAL_INDEX),
      this.count('processing', PROCESSING_BY_LEASE_EXPIRY_INDEX),
      this.count('failed', ONE_BUSY_EVENT_PER_PATIENT_INDEX),
      this.findOldestPending(),
    ]);

    return {
      pending,
      processing,
      failed,
      oldestPendingReceivedAt: oldestPending?.receivedAt ?? null,
    };
  }

  private count(
    status: 'pending' | 'processing' | 'failed',
    index: string,
  ): Promise<number> {
    return this.model.countDocuments({ status }, { hint: index });
  }

  private findOldestPending(): Promise<Pick<Event, 'receivedAt'> | null> {
    const pendingEvents = { status: 'pending' } as const;
    const oldestFirst = { receivedAt: 1 } as const;

    return this.model
      .findOne(pendingEvents)
      .sort(oldestFirst)
      .select({ receivedAt: 1, _id: 0 })
      .hint(PENDING_BY_ARRIVAL_INDEX)
      .lean<Pick<Event, 'receivedAt'>>();
  }
}
