import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DatabaseModule } from '../../database/database.module.js';
import { ExternalSystemModule } from '../../integrations/external-system/external-system.module.js';
import { OperationsController } from './operations/operations.controller.js';
import { OperationsService } from './operations/operations.service.js';
import { EventsController } from './ingestion/events.controller.js';
import { EventQueue } from './repositories/event-queue.js';
import { EventResults } from './repositories/event-results.js';
import { EventsRepository } from './repositories/events.repository.js';
import { IngestService } from './ingestion/ingest.service.js';
import { EventProcessor } from './processing/event-processor.js';
import { FailureHandler } from './processing/failure-handler.js';
import { EventSelector } from './processing/event-selector.js';
import { EventWorker } from './processing/event-worker.js';
import { Event, EventSchema } from './schemas/event.schema.js';

@Module({
  imports: [
    DatabaseModule,
    ExternalSystemModule,
    MongooseModule.forFeature([{ name: Event.name, schema: EventSchema }]),
  ],
  controllers: [EventsController, OperationsController],
  providers: [
    IngestService,
    EventsRepository,
    EventQueue,
    EventResults,
    OperationsService,
    FailureHandler,
    EventProcessor,
    EventSelector,
    EventWorker,
  ],
})
export class EventsModule {}
