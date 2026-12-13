import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  describeError,
  getErrorName,
} from '../../../infrastructure/logging/describe-error.js';
import { EventFailures } from '../storage/event-failures.js';
import { TakenEvent } from '../storage/event.schema.js';
import { retryDelayInMilliseconds } from './retry-delay.js';

/** Decides what happens to an event whose attempt failed: another attempt, or `failed`. */
@Injectable()
export class FailureHandler {
  private readonly logger = new Logger(FailureHandler.name);
  private readonly firstRetryDelayInMilliseconds: number;
  private readonly maxAttempts: number;

  constructor(
    private readonly failures: EventFailures,
    config: ConfigService,
  ) {
    this.firstRetryDelayInMilliseconds =
      config.getOrThrow<number>('RETRY_DELAY_MS');
    this.maxAttempts = config.getOrThrow<number>('MAX_ATTEMPTS');
  }

  /**
   * Tells whether the event was taken more times than allowed. It happens when
   * workers keep dying while they process it, so it never reaches a failure.
   *
   * @param event - Event a worker just took.
   */
  hasExceededAttempts(event: TakenEvent): boolean {
    return event.attempts > this.maxAttempts;
  }

  /**
   * Schedules the next attempt of the event, with a wait that grows at each
   * attempt, or marks it `failed` after the last one. It never rejects: if the
   * write fails, the event keeps its lease and is taken again when it expires.
   *
   * @param event - Event whose attempt failed.
   * @param error - What made the attempt fail.
   */
  async handle(event: TakenEvent, error: unknown): Promise<void> {
    this.logger.error(
      `Failed to process event ${event._id}: ${describeError(error)}`,
    );
    const errorName = getErrorName(error);
    const hasAttemptsLeft = event.attempts < this.maxAttempts;

    await this.record(event, () =>
      hasAttemptsLeft
        ? this.scheduleRetry(event, errorName)
        : this.markFailed(event, errorName),
    );
  }

  /**
   * Marks as `failed` an event that exceeded its attempts, without calling the
   * external system again. It never rejects.
   *
   * @param event - Event a worker just took.
   */
  async failExceeded(event: TakenEvent): Promise<void> {
    await this.record(event, () => this.markFailed(event));
  }

  private async record(
    event: TakenEvent,
    write: () => Promise<void>,
  ): Promise<void> {
    try {
      await write();
    } catch (writeError) {
      this.logger.error(
        `Failed to record the failure of event ${event._id}: ${describeError(writeError)}`,
      );
    }
  }

  private async scheduleRetry(
    event: TakenEvent,
    errorName: string,
  ): Promise<void> {
    const wait = retryDelayInMilliseconds(
      event.attempts,
      this.firstRetryDelayInMilliseconds,
    );
    const retryAt = new Date(Date.now() + wait);
    const wasScheduled = await this.failures.scheduleRetry(
      event._id,
      event.leaseToken,
      errorName,
      retryAt,
    );

    if (!wasScheduled) {
      this.warnLeaseLost(event);
    }
  }

  private async markFailed(
    event: TakenEvent,
    errorName?: string,
  ): Promise<void> {
    const wasMarked = await this.failures.markFailed(
      event._id,
      event.leaseToken,
      errorName,
    );

    if (!wasMarked) {
      this.warnLeaseLost(event);
      return;
    }

    this.logger.error(
      `Event ${event._id} failed permanently after ${event.attempts} attempts`,
    );
  }

  private warnLeaseLost(event: TakenEvent): void {
    this.logger.warn(
      `Failure of event ${event._id} not recorded: its lease was lost`,
    );
  }
}
