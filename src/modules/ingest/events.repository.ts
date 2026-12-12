import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Event } from './schemas/event.schema.js';

@Injectable()
export class EventsRepository {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

  async create(event: Event): Promise<string> {
    const created = await this.model.create(event);
    return created.id;
  }
}
