import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Event } from '../schemas/event.schema.js';

const DUPLICATE_KEY = 11000;

@Injectable()
export class EventsRepository {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

  // Stores the event once; a repeat only counts. See ADR 0010.
  async store(event: Omit<Event, 'duplicates'>): Promise<void> {
    try {
      await this.model.create(event);
    } catch (error) {
      if ((error as { code?: number }).code !== DUPLICATE_KEY) throw error;
      // Awaited: the journaled update also proves the first insert is durable.
      await this.model.updateOne(
        { _id: event._id },
        { $inc: { duplicates: 1 } },
      );
    }
  }
}
