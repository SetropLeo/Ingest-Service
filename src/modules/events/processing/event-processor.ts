import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ExternalSystem } from '../../../integrations/external-system/external-system.js';
import { EventResults } from '../repositories/event-results.js';
import { Event, TakenEvent } from '../schemas/event.schema.js';
import { FailureHandler } from './failure-handler.js';
import { isOutOfOrder } from './out-of-order.js';

@Injectable()
export class EventProcessor {
  private readonly logger = new Logger(EventProcessor.name);
  private readonly timeoutInMilliseconds: number;

  constructor(
    private readonly externalSystem: ExternalSystem,
    private readonly results: EventResults,
    private readonly failureHandler: FailureHandler,
    config: ConfigService,
  ) {
    this.timeoutInMilliseconds = config.getOrThrow<number>(
      'EXTERNAL_SYSTEM_TIMEOUT_MS',
    );
  }

  /**
   * Sends one taken event to the external system and records the answer. The
   * call is cancelled after `EXTERNAL_SYSTEM_TIMEOUT_MS`. It never rejects, so
   * one failing event cannot affect the others. A failure goes to the failure
   * handler, which schedules the next attempt or gives the event up. An event
   * taken more times than allowed is given up without calling the system. An
   * answer is refused, with a warning, when the lease was lost in the meantime.
   *
   * @param event - Event already marked as `processing`, with its lease.
   */
  async process(event: TakenEvent): Promise<void> {
    if (this.failureHandler.hasExceededAttempts(event)) {
      await this.failureHandler.failExceeded(event);
      return;
    }

    const timeout = AbortSignal.timeout(this.timeoutInMilliseconds);

    try {
      await this.callAndRecord(event, timeout);
    } catch (error) {
      const failure = this.nameTheFailure(error, timeout);
      await this.failureHandler.handle(event, failure);
    }
  }

  private async callAndRecord(
    event: TakenEvent,
    timeout: AbortSignal,
  ): Promise<void> {
    const outcome = await this.externalSystem.process(
      {
        id: event._id,
        patientId: event.patientId,
        type: event.type,
        data: event.data,
        ts: event.ts,
      },
      timeout,
    );
    const outOfOrder = await this.findOutOfOrder(event);
    const wasRecorded = await this.results.complete(
      event._id,
      event.leaseToken,
      outcome,
      outOfOrder,
    );

    if (!wasRecorded) {
      this.logger.warn(
        `Result of event ${event._id} not recorded: its lease was lost`,
      );
    }
  }

  /**
   * A call cancelled by the timeout rejects with a generic `AbortError`. The
   * reason of the signal, a `TimeoutError`, is what tells it from other failures.
   */
  private nameTheFailure(error: unknown, timeout: AbortSignal): unknown {
    const wasAborted = error instanceof Error && error.name === 'AbortError';
    const wasTimeout = wasAborted && timeout.aborted;

    return wasTimeout ? timeout.reason : error;
  }

  /**
   * Looked up when the event finishes and saved in the same write as the outcome,
   * so it is never lost between two writes. The patient has no other event in
   * `processing`, so nothing changes the answer until then.
   */
  private async findOutOfOrder(event: Event): Promise<boolean> {
    const latestProcessed = await this.results.findLatestProcessedOf(
      event.patientId,
    );

    return isOutOfOrder(event, latestProcessed);
  }
}
