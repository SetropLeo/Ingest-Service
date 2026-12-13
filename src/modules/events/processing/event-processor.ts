import { Injectable, Logger } from '@nestjs/common';
import { ExternalSystem } from '../../../infrastructure/external-system/external-system.js';
import { describeError } from '../../../infrastructure/logging/describe-error.js';
import { EventsRepository } from '../storage/events.repository.js';
import { Event } from '../storage/event.schema.js';

@Injectable()
export class EventProcessor {
  private readonly logger = new Logger(EventProcessor.name);

  constructor(
    private readonly externalSystem: ExternalSystem,
    private readonly repository: EventsRepository,
  ) {}

  /**
   * Sends one taken event to the external system and records the answer.
   * It never rejects, so one failing event cannot affect the others. A failure
   * is logged and leaves the event in `processing`.
   *
   * @param event - Event already marked as `processing`.
   */
  async process(event: Event): Promise<void> {
    try {
      const outcome = await this.externalSystem.process({
        id: event._id,
        patientId: event.patientId,
        type: event.type,
        data: event.data,
        ts: event.ts,
      });
      await this.repository.complete(event._id, outcome);
    } catch (error) {
      this.logger.error(
        `Failed to process event ${event._id}: ${describeError(error)}`,
      );
    }
  }
}
