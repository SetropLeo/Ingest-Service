import { Injectable, Logger } from '@nestjs/common';
import { ExternalSystem } from '../../../infrastructure/external-system/external-system.js';
import { describeError } from '../../../infrastructure/logging/describe-error.js';
import { EventQueue } from '../storage/event-queue.js';
import { Event } from '../storage/event.schema.js';
import { isOutOfOrder } from './out-of-order.js';

@Injectable()
export class EventProcessor {
  private readonly logger = new Logger(EventProcessor.name);

  constructor(
    private readonly externalSystem: ExternalSystem,
    private readonly queue: EventQueue,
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
      const outOfOrder = await this.findOutOfOrder(event);
      await this.queue.complete(event._id, outcome, outOfOrder);
    } catch (error) {
      this.logger.error(
        `Failed to process event ${event._id}: ${describeError(error)}`,
      );
    }
  }

  /**
   * Looked up when the event finishes and saved in the same write as the outcome,
   * so it is never lost between two writes. The patient has no other event in
   * `processing`, so nothing changes the answer until then.
   */
  private async findOutOfOrder(event: Event): Promise<boolean> {
    const latestProcessed = await this.queue.findLatestProcessedOf(
      event.patientId,
    );

    return isOutOfOrder(event, latestProcessed);
  }
}
