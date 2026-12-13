import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Event, NewEvent } from '../schemas/event.schema.js';

const DUPLICATE_KEY_ERROR_CODE = 11000;

@Injectable()
export class EventsRepository {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

  // Stores the event once; a repeat is only counted. See ADR 0010.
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

      // Must be awaited: this journaled write proves the first one is durable too.
      await this.countDuplicate(event._id);
    }
  }

  private async countDuplicate(eventId: string): Promise<void> {
    const storedEvent = { _id: eventId };
    const addOneDuplicate = { $inc: { duplicates: 1 } };

    await this.model.updateOne(storedEvent, addOneDuplicate);
  }
}
