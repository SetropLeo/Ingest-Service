import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Event, NewEvent } from './event.schema.js';

const DUPLICATE_KEY_ERROR_CODE = 11000;

@Injectable()
export class EventsRepository implements OnModuleInit {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

  /**
   * Creates the indexes before the application starts, instead of leaving it to
   * Mongoose in the background, where a failure would go unnoticed.
   *
   * @throws When an index cannot be created, which stops the application.
   */
  async onModuleInit(): Promise<void> {
    await this.model.createIndexes();
  }

  /**
   * Stores an event once. A repeated event is only counted.
   *
   * @param event - Event to store, identified by `_id`.
   * @throws When MongoDB does not confirm the write.
   */
  async store(event: NewEvent): Promise<void> {
    try {
      await this.model.create(event);
    } catch (error) {
      const operationError = error as { code?: number };
      const isDuplicateKeyError =
        operationError.code === DUPLICATE_KEY_ERROR_CODE;

      if (!isDuplicateKeyError) {
        throw error;
      }

      // Awaited because its confirmation proves the first write is on disk too.
      await this.countDuplicate(event._id);
    }
  }

  /**
   * Takes the oldest pending event and marks it as processing, in one operation,
   * so two workers never take the same event.
   *
   * @returns The event as it is now, or `null` when none is pending.
   * @throws When MongoDB does not confirm the update.
   */
  async takeNext(): Promise<Event | null> {
    const pendingEvent = { status: 'pending' } as const;
    const markAsProcessing = {
      $set: { status: 'processing', startedAt: new Date() },
    };
    const oldestFirst = { ts: 1 } as const;

    return this.model
      .findOneAndUpdate(pendingEvent, markAsProcessing, {
        sort: oldestFirst,
        returnDocument: 'after',
      })
      .lean<Event>();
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

  private async countDuplicate(eventId: string): Promise<void> {
    const storedEvent = { _id: eventId };
    const addOneDuplicate = { $inc: { duplicates: 1 } };

    await this.model.updateOne(storedEvent, addOneDuplicate);
  }
}
