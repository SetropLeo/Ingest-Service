import {
  BeforeApplicationShutdown,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describeError } from '../../../infrastructure/logging/describe-error.js';
import { TakenEvent } from '../storage/event.schema.js';
import { EventProcessor } from './event-processor.js';
import { EventSelector } from './event-selector.js';

/** Longest wait for the running events at shutdown. What is left is recovered by its lease. */
const SHUTDOWN_DRAIN_LIMIT_MS = 10_000;

/** Takes events from the queue and keeps up to `WORKER_CONCURRENCY` running. */
@Injectable()
export class EventWorker
  implements OnApplicationBootstrap, OnModuleDestroy, BeforeApplicationShutdown
{
  private readonly logger = new Logger(EventWorker.name);
  private readonly concurrency: number;
  private readonly pollIntervalInMilliseconds: number;
  private readonly running = new Set<Promise<void>>();
  private stopped = false;
  private loop: Promise<void> = Promise.resolve();
  private wakeUpPoll: () => void = () => undefined;

  constructor(
    private readonly selector: EventSelector,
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
    this.loop = this.runLoop();
  }

  /** Stops taking events, and cuts short a wait for new ones. */
  onModuleDestroy(): void {
    this.stopped = true;
    this.wakeUpPoll();
  }

  /**
   * Waits for the running events, up to a limit, so they can record their
   * results. Nest runs this before `onApplicationShutdown`, where Mongoose
   * closes the connection, so the writes still have a connection.
   */
  async beforeApplicationShutdown(): Promise<void> {
    const allFinished = this.waitForRunningEvents();
    const finishedInTime = await this.finishesWithin(
      allFinished,
      SHUTDOWN_DRAIN_LIMIT_MS,
    );

    if (!finishedInTime) {
      this.logger.warn(
        `${this.running.size} events still running at shutdown, left to their leases`,
      );
    }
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
  private async takeNextEvent(): Promise<TakenEvent | null> {
    try {
      return await this.selector.takeNext();
    } catch (error) {
      // A take cut off by the shutdown is expected, so it is not logged.
      if (!this.stopped) {
        this.logger.error(`Failed to take an event: ${describeError(error)}`);
      }
      return null;
    }
  }

  private startProcessing(event: TakenEvent): void {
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
      this.wakeUpPoll = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }

  /** The loop first, because a take in progress can still start one more event. */
  private async waitForRunningEvents(): Promise<void> {
    await this.loop;
    await Promise.allSettled(this.running);
  }

  /** Tells whether the work finished before the limit, without failing if it did not. */
  private async finishesWithin(
    work: Promise<void>,
    limitInMilliseconds: number,
  ): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    const limit = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), limitInMilliseconds);
      timer.unref();
    });
    const finished = work.then(() => true);

    try {
      return await Promise.race([finished, limit]);
    } finally {
      clearTimeout(timer);
    }
  }
}
