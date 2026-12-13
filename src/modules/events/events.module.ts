import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { EventsController } from './ingestion/events.controller.js';
import { EventsRepository } from './storage/events.repository.js';
import { IngestService } from './ingestion/ingest.service.js';
import { Event, EventSchema } from './storage/event.schema.js';

@Module({
  imports: [
    DatabaseModule,
    MongooseModule.forFeature([{ name: Event.name, schema: EventSchema }]),
  ],
  controllers: [EventsController],
  providers: [IngestService, EventsRepository],
})
export class EventsModule {}
