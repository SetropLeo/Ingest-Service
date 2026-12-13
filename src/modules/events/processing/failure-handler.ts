import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  describeError,
  getErrorName,
} from '../../../infrastructure/logging/describe-error.js';
import { EventFailures } from '../storage/event-failures.js';
import { TakenEvent } from '../storage/event.schema.js';
import { retryDelayInMilliseconds } from './retry-delay.js';

/** Decides what happens to an event whose attempt failed. */
@Injectable()
export class FailureHandler {
  private readonly logger = new Logger(FailureHandler.name);
  private readonly firstRetryDelayInMilliseconds: number;

  constructor(
    private readonly failures: EventFailures,
    config: ConfigService,
  ) {
    this.firstRetryDelayInMilliseconds =
      config.getOrThrow<number>('RETRY_DELAY_MS');
  }

  /**
   * Schedules the next attempt of the event, with a wait that grows at each
   * attempt. It never rejects: if the write fails, the event keeps its lease
   * and is taken again when the lease expires.
   *
   * @param event - Event whose attempt failed.
   * @param error - What made the attempt fail.
   */
  async handle(event: TakenEvent, error: unknown): Promise<void> {
    this.logger.error(
      `Failed to process event ${event._id}: ${describeError(error)}`,
    );

    try {
      await this.scheduleRetry(event, error);
    } catch (writeError) {
      this.logger.error(
        `Failed to schedule the retry of event ${event._id}: ${describeError(writeError)}`,
      );
    }
  }

  private async scheduleRetry(
    event: TakenEvent,
    error: unknown,
  ): Promise<void> {
    const wait = retryDelayInMilliseconds(
      event.attempts,
      this.firstRetryDelayInMilliseconds,
    );
    const retryAt = new Date(Date.now() + wait);
    const wasScheduled = await this.failures.scheduleRetry(
      event._id,
      event.leaseToken,
      getErrorName(error),
      retryAt,
    );

    if (!wasScheduled) {
      this.logger.warn(
        `Retry of event ${event._id} not scheduled: its lease was lost`,
      );
    }
  }
}
