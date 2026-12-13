import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describeError } from '../../../infrastructure/logging/describe-error.js';
import { EventsRepository } from '../storage/events.repository.js';
import { Event } from '../storage/event.schema.js';
import { EventProcessor } from './event-processor.js';

/** Takes events from the queue and keeps up to `WORKER_CONCURRENCY` running. */
@Injectable()
export class EventWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(EventWorker.name);
  private readonly concurrency: number;
  private readonly pollIntervalInMilliseconds: number;
  private readonly running = new Set<Promise<void>>();
  private stopped = false;

  constructor(
    private readonly repository: EventsRepository,
    private readonly processor: EventProcessor,
    config: ConfigService,
  ) {
    this.concurrency = config.getOrThrow<number>('WORKER_CONCURRENCY');
    this.pollIntervalInMilliseconds = config.getOrThrow<number>(
      'WORKER_POLL_INTERVAL_MS',
    );
  }

  /** Starts the loop without waiting for it, once every module has started. */
  onApplicationBootstrap(): void {
    void this.runLoop();
  }

  /** Stops taking events. The ones already running are left to finish. */
  onModuleDestroy(): void {
    this.stopped = true;
  }

  private async runLoop(): Promise<void> {
    while (!this.stopped) {
      await this.waitForFreeSlot();

      if (this.stopped) {
        break;
      }

      const event = await this.takeNextEvent();

      if (event) {
        this.startProcessing(event);
      } else {
        await this.waitBeforeNextPoll();
      }
    }
  }

  private async waitForFreeSlot(): Promise<void> {
    while (this.running.size >= this.concurrency) {
      await Promise.race(this.running);
    }
  }

  /** Returns `null` when nothing is pending or the database failed. */
  private async takeNextEvent(): Promise<Event | null> {
    try {
      return await this.repository.takeNext();
    } catch (error) {
      // A take cut off by the shutdown is expected, so it is not logged.
      if (!this.stopped) {
        this.logger.error(`Failed to take an event: ${describeError(error)}`);
      }
      return null;
    }
  }

  private startProcessing(event: Event): void {
    const processing = this.processor
      .process(event)
      .finally(() => this.running.delete(processing));

    this.running.add(processing);
  }

  private waitBeforeNextPoll(): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, this.pollIntervalInMilliseconds);
      // A pending wait must not keep the process alive after shutdown.
      timer.unref();
    });
  }
}
