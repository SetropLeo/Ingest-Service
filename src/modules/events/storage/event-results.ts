import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Event } from './event.schema.js';

/** Where an event sits in the order of its patient, which is `ts` and then `_id`. */
export type EventPosition = Pick<Event, '_id' | 'ts'>;

/** What happens to an event when its processing ends. */
@Injectable()
export class EventResults {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

  /**
   * Finds the processed event that comes last in the order of its patient.
   *
   * @param patientId - Patient to look at.
   * @returns Its position, or `null` when the patient has none processed.
   * @throws When MongoDB does not answer.
   */
  async findLatestProcessedOf(
    patientId: string,
  ): Promise<EventPosition | null> {
    const processedOfPatient = { patientId, status: 'processed' } as const;
    const latestFirst = { ts: -1, _id: -1 } as const;

    return this.model
      .findOne(processedOfPatient)
      .sort(latestFirst)
      .select({ ts: 1 })
      .lean<EventPosition>();
  }

  /**
   * Marks an event as processed and keeps what the external system answered,
   * only if the lease is still the one of the caller. A worker whose lease
   * expired and was taken by another cannot overwrite the result of the other.
   *
   * @param eventId - Event that finished.
   * @param leaseToken - Token of the lease the caller took the event with.
   * @param outcome - Answer of the external system.
   * @param outOfOrder - Whether a newer event of the patient was processed before.
   * @returns `true` when the result was recorded, `false` when the lease was lost.
   * @throws When MongoDB does not confirm the update.
   */
  async complete(
    eventId: string,
    leaseToken: string,
    outcome: Record<string, unknown>,
    outOfOrder: boolean,
  ): Promise<boolean> {
    const stillLeased = {
      _id: eventId,
      status: 'processing',
      leaseToken,
    } as const;
    const markAsProcessed = {
      $set: {
        status: 'processed',
        processedAt: new Date(),
        outcome,
        outOfOrder,
      },
    };

    const result = await this.model.updateOne(stillLeased, markAsProcessed);

    return result.matchedCount === 1;
  }
}
