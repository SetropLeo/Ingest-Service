import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { ExternalSystemModule } from '../../infrastructure/external-system/external-system.module.js';
import { OperationsController } from './operations/operations.controller.js';
import { OperationsService } from './operations/operations.service.js';
import { EventRequeue } from './storage/event-requeue.js';
import { EventStatistics } from './storage/event-statistics.js';
import { EventsController } from './ingestion/events.controller.js';
import { EventFailures } from './storage/event-failures.js';
import { EventQueue } from './storage/event-queue.js';
import { EventRecovery } from './storage/event-recovery.js';
import { EventResults } from './storage/event-results.js';
import { EventsRepository } from './storage/events.repository.js';
import { IngestService } from './ingestion/ingest.service.js';
import { EventProcessor } from './processing/event-processor.js';
import { FailureHandler } from './processing/failure-handler.js';
import { EventSelector } from './processing/event-selector.js';
import { EventWorker } from './processing/event-worker.js';
import { Event, EventSchema } from './storage/event.schema.js';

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
    EventRecovery,
    EventResults,
    EventFailures,
    EventStatistics,
    EventRequeue,
    OperationsService,
    FailureHandler,
    EventProcessor,
    EventSelector,
    EventWorker,
  ],
})
export class EventsModule {}
