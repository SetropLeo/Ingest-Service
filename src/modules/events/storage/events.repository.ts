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

  private async countDuplicate(eventId: string): Promise<void> {
    const storedEvent = { _id: eventId };
    const addOneDuplicate = { $inc: { duplicates: 1 } };

    await this.model.updateOne(storedEvent, addOneDuplicate);
  }
}
