import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { EventsController } from './controllers/events.controller.js';
import { EventsRepository } from './repositories/events.repository.js';
import { IngestService } from './services/ingest.service.js';
import { Event, EventSchema } from './schemas/event.schema.js';

@Module({
  imports: [
    DatabaseModule,
    MongooseModule.forFeature([{ name: Event.name, schema: EventSchema }]),
  ],
  controllers: [EventsController],
  providers: [IngestService, EventsRepository],
})
export class IngestModule {}
