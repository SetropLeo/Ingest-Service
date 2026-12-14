import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExternalSystem } from '../../../integrations/external-system/external-system.js';
import { TakenEvent } from '../schemas/event.schema.js';
import { EventResults } from '../repositories/event-results.js';
import { EventProcessor } from './event-processor.js';
import { EventSelector } from './event-selector.js';
import { FailureHandler } from './failure-handler.js';
import { EventWorker } from './event-worker.js';

const POLL_INTERVAL = 500;

function eventNumber(number: number): TakenEvent {
  return {
    _id: `event-${number}`,
    patientId: 'p-secret-1',
    type: 'heart-rate',
    data: {},
    ts: new Date(2026, 11, 12, 10, 0, number),
    receivedAt: new Date(),
    duplicates: 0,
    status: 'processing',
    attempts: 1,
    leaseToken: `token-${number}`,
    leaseExpiresAt: new Date(2026, 11, 12, 10, 1, number),
  };
}

describe('EventWorker', () => {
  const selector = { takeNext: vi.fn() };
  const results = { complete: vi.fn(), findLatestProcessedOf: vi.fn() };
  const failureHandler = {
    handle: vi.fn(),
    hasExceededAttempts: vi.fn(),
    failExceeded: vi.fn(),
  };
  const externalSystem = { process: vi.fn() };
  const logError = vi.spyOn(Logger.prototype, 'error');
  const logWarning = vi.spyOn(Logger.prototype, 'warn');
  let finishCall: Array<() => void>;
  let worker: EventWorker;

  function createWorker(concurrency: number): EventWorker {
    const settings = {
      WORKER_CONCURRENCY: concurrency,
      WORKER_POLL_INTERVAL_MS: POLL_INTERVAL,
      EXTERNAL_SYSTEM_TIMEOUT_MS: 15000,
    };
    const config = {
      getOrThrow: (name: keyof typeof settings) => settings[name],
    };
    const processor = new EventProcessor(
      externalSystem as unknown as ExternalSystem,
      results as unknown as EventResults,
      failureHandler as unknown as FailureHandler,
      config as unknown as ConfigService,
    );

    return new EventWorker(
      selector as unknown as EventSelector,
      processor,
      config as unknown as ConfigService,
    );
  }

  /** The queue always has another event. */
  function fillQueue(): void {
    let taken = 0;
    selector.takeNext.mockImplementation(async () => eventNumber(++taken));
  }

  /** Lets the loop run until it has to wait for a timer or a call. */
  const settle = () => vi.advanceTimersByTimeAsync(0);

  const calledEventIds = () =>
    externalSystem.process.mock.calls.map(([input]) => input.id);

  beforeEach(() => {
    vi.useFakeTimers();
    logError.mockImplementation(() => undefined);
    logWarning.mockImplementation(() => undefined);
    results.findLatestProcessedOf.mockResolvedValue(null);
    results.complete.mockResolvedValue(true);
    failureHandler.handle.mockResolvedValue(undefined);
    finishCall = [];
    externalSystem.process.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishCall.push(() => resolve({ result: 'ok' }));
        }),
    );
  });

  afterEach(() => {
    worker.onModuleDestroy();
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  it('runs at most as many events as the concurrency limit', async () => {
    fillQueue();
    worker = createWorker(3);

    worker.onApplicationBootstrap();
    await settle();

    expect(externalSystem.process).toHaveBeenCalledTimes(3);
    expect(selector.takeNext).toHaveBeenCalledTimes(3);

    finishCall[0]();
    await settle();

    expect(externalSystem.process).toHaveBeenCalledTimes(4);
  });

  it('takes another event without waiting for the first to finish', async () => {
    fillQueue();
    worker = createWorker(2);

    worker.onApplicationBootstrap();
    await settle();

    expect(calledEventIds()).toEqual(['event-1', 'event-2']);
  });

  it('waits the poll interval when no event is pending', async () => {
    selector.takeNext.mockResolvedValue(null);
    worker = createWorker(2);

    worker.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL - 1);
    expect(selector.takeNext).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(selector.takeNext).toHaveBeenCalledTimes(2);
  });

  it('keeps going after a database error, logging only its name and code', async () => {
    const databaseError = Object.assign(
      new Error('mongodb://user:secret@host'),
      {
        name: 'MongoNetworkError',
      },
    );
    selector.takeNext
      .mockRejectedValueOnce(databaseError)
      .mockResolvedValueOnce(eventNumber(1))
      .mockResolvedValue(null);
    worker = createWorker(2);

    worker.onApplicationBootstrap();
    await settle();

    expect(logError).toHaveBeenCalledWith(
      'Failed to take an event: MongoNetworkError (code: none)',
    );
    expect(externalSystem.process).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL);

    expect(calledEventIds()).toEqual(['event-1']);
  });

  it('frees the slot of a failing event, so the others are still processed', async () => {
    fillQueue();
    externalSystem.process.mockRejectedValueOnce(new Error('boom'));
    worker = createWorker(1);

    worker.onApplicationBootstrap();
    await settle();

    expect(calledEventIds()).toEqual(['event-1', 'event-2']);
    expect(results.complete).not.toHaveBeenCalled();
  });

  it('stops taking events at shutdown while it waits for new ones', async () => {
    selector.takeNext.mockResolvedValue(null);
    worker = createWorker(2);

    worker.onApplicationBootstrap();
    await settle();
    worker.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 5);

    expect(selector.takeNext).toHaveBeenCalledTimes(1);
  });

  it('does not log a take that fails because of the shutdown', async () => {
    let failTake: (error: Error) => void = () => undefined;
    selector.takeNext.mockImplementation(
      () => new Promise((_resolve, reject) => (failTake = reject)),
    );
    worker = createWorker(2);

    worker.onApplicationBootstrap();
    await settle();
    worker.onModuleDestroy();
    failTake(new Error('connection closed'));
    await settle();

    expect(logError).not.toHaveBeenCalled();
  });

  it('stops taking events at shutdown while it waits for a free slot', async () => {
    fillQueue();
    worker = createWorker(1);

    worker.onApplicationBootstrap();
    await settle();
    worker.onModuleDestroy();
    finishCall[0]();
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 5);

    expect(selector.takeNext).toHaveBeenCalledTimes(1);
  });

  describe('at shutdown', () => {
    const SHUTDOWN_LIMIT = 10_000;

    it('waits for the running events before it lets the shutdown go on', async () => {
      fillQueue();
      worker = createWorker(2);
      worker.onApplicationBootstrap();
      await settle();
      worker.onModuleDestroy();
      const onDrained = vi.fn();

      const draining = worker.beforeApplicationShutdown().then(onDrained);
      await vi.advanceTimersByTimeAsync(SHUTDOWN_LIMIT - 1);
      expect(onDrained).not.toHaveBeenCalled();

      finishCall.forEach((finish) => finish());
      await draining;

      expect(results.complete).toHaveBeenCalledTimes(2);
      expect(logWarning).not.toHaveBeenCalled();
    });

    it('stops waiting after the limit and says how many events are left', async () => {
      fillQueue();
      worker = createWorker(2);
      worker.onApplicationBootstrap();
      await settle();
      worker.onModuleDestroy();

      const draining = worker.beforeApplicationShutdown();
      await vi.advanceTimersByTimeAsync(SHUTDOWN_LIMIT);
      await draining;

      expect(logWarning).toHaveBeenCalledWith(
        '2 events still running at shutdown, left to their leases',
      );
    });

    it('does not wait for the poll interval when it is idle', async () => {
      selector.takeNext.mockResolvedValue(null);
      worker = createWorker(2);
      worker.onApplicationBootstrap();
      await settle();
      worker.onModuleDestroy();

      await worker.beforeApplicationShutdown();

      expect(selector.takeNext).toHaveBeenCalledTimes(1);
    });
  });
});
