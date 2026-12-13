import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { isDuplicateKeyError } from './duplicate-key-error.js';
import {
  Event,
  ONE_PROCESSING_EVENT_PER_PATIENT_INDEX,
} from './event.schema.js';

/** The events seen as a queue: what a worker takes and what it finishes. */
@Injectable()
export class EventQueue {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

  /**
   * Takes the oldest pending event of a patient that has no event in
   * `processing`, and marks it as processing.
   *
   * @returns The event as it is now, or `null` when none can be taken now.
   * @throws When MongoDB does not confirm the update.
   */
  async takeNext(): Promise<Event | null> {
    const busyPatients = await this.findBusyPatients();
    const oldestEvent = await this.findOldestPendingOutside(busyPatients);

    if (oldestEvent === null) {
      return null;
    }

    return this.take(oldestEvent._id);
  }

  /**
   * Marks an event as processed and keeps what the external system answered.
   *
   * @param eventId - Event that finished.
   * @param outcome - Answer of the external system.
   * @throws When MongoDB does not confirm the update.
   */
  async complete(
    eventId: string,
    outcome: Record<string, unknown>,
  ): Promise<void> {
    const storedEvent = { _id: eventId };
    const markAsProcessed = {
      $set: { status: 'processed', processedAt: new Date(), outcome },
    };

    await this.model.updateOne(storedEvent, markAsProcessed);
  }

  private async findBusyPatients(): Promise<string[]> {
    const processingEvents = { status: 'processing' } as const;
    const events = await this.model
      .find(processingEvents)
      .select({ patientId: 1, _id: 0 })
      // MongoDB does not choose this index alone, and without it reads everything.
      .hint(ONE_PROCESSING_EVENT_PER_PATIENT_INDEX)
      .lean<Array<{ patientId: string }>>();

    return events.map((event) => event.patientId);
  }

  private async findOldestPendingOutside(
    busyPatients: string[],
  ): Promise<{ _id: string } | null> {
    const pendingOfFreePatients = {
      status: 'pending',
      patientId: { $nin: busyPatients },
    } as const;
    const oldestFirst = { ts: 1, _id: 1 } as const;

    return this.model
      .findOne(pendingOfFreePatients)
      .sort(oldestFirst)
      .select({ _id: 1 })
      .lean<{ _id: string }>();
  }

  /**
   * Marks the event as processing only if it is still pending. A duplicate key
   * error means the patient became busy in the meantime, which is not a failure.
   */
  private async take(eventId: string): Promise<Event | null> {
    const stillPending = { _id: eventId, status: 'pending' } as const;
    const markAsProcessing = {
      $set: { status: 'processing', startedAt: new Date() },
    };

    try {
      return await this.model
        .findOneAndUpdate(stillPending, markAsProcessing, {
          returnDocument: 'after',
        })
        .lean<Event>();
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return null;
      }
      throw error;
    }
  }
}
