import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExternalSystem } from '../../../integrations/external-system/external-system.js';
import { EventResults } from '../repositories/event-results.js';
import { TakenEvent } from '../schemas/event.schema.js';
import { EventProcessor } from './event-processor.js';
import { FailureHandler } from './failure-handler.js';

const event: TakenEvent = {
  _id: 'event-1',
  patientId: 'p-secret-1',
  type: 'heart-rate',
  data: { bpm: 72 },
  ts: new Date('2026-12-12T10:00:00Z'),
  receivedAt: new Date('2026-12-12T10:00:01Z'),
  duplicates: 0,
  status: 'processing',
  startedAt: new Date('2026-12-12T10:00:02Z'),
  attempts: 1,
  leaseToken: 'token-1',
  leaseExpiresAt: new Date('2026-12-12T10:00:32Z'),
};

describe('EventProcessor', () => {
  const externalSystem = { process: vi.fn() };
  const TIMEOUT = 50;
  const config = { getOrThrow: () => TIMEOUT };
  const results = { complete: vi.fn(), findLatestProcessedOf: vi.fn() };
  const failureHandler = {
    handle: vi.fn(),
    hasExceededAttempts: vi.fn(),
    failExceeded: vi.fn(),
  };
  const processor = new EventProcessor(
    externalSystem as unknown as ExternalSystem,
    results as unknown as EventResults,
    failureHandler as unknown as FailureHandler,
    config as unknown as ConfigService,
  );
  const logWarning = vi
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);

  beforeEach(() => {
    vi.resetAllMocks();
    logWarning.mockImplementation(() => undefined);
    results.complete.mockResolvedValue(true);
    results.findLatestProcessedOf.mockResolvedValue(null);
    failureHandler.handle.mockResolvedValue(undefined);
    failureHandler.failExceeded.mockResolvedValue(undefined);
    failureHandler.hasExceededAttempts.mockReturnValue(false);
  });

  it('sends the event with its id and records the answer', async () => {
    const outcome = { result: 'ok' };
    externalSystem.process.mockResolvedValue(outcome);

    await processor.process(event);

    expect(externalSystem.process).toHaveBeenCalledWith(
      {
        id: 'event-1',
        patientId: 'p-secret-1',
        type: 'heart-rate',
        data: { bpm: 72 },
        ts: event.ts,
      },
      expect.any(AbortSignal),
    );
    expect(results.complete).toHaveBeenCalledWith(
      'event-1',
      'token-1',
      outcome,
      false,
    );
  });

  it('flags the event when a newer one of the patient was processed before', async () => {
    externalSystem.process.mockResolvedValue({ result: 'ok' });
    results.findLatestProcessedOf.mockResolvedValue({
      _id: 'event-0',
      ts: new Date('2026-12-12T10:05:00Z'),
    });

    await processor.process(event);

    expect(results.findLatestProcessedOf).toHaveBeenCalledWith('p-secret-1');
    expect(results.complete).toHaveBeenCalledWith(
      'event-1',
      'token-1',
      { result: 'ok' },
      true,
    );
  });

  it('does not complete the event when the order cannot be checked', async () => {
    externalSystem.process.mockResolvedValue({ result: 'ok' });
    results.findLatestProcessedOf.mockRejectedValue(new Error('boom'));

    await expect(processor.process(event)).resolves.toBeUndefined();

    expect(results.complete).not.toHaveBeenCalled();
  });

  it('cancels the call after the timeout', async () => {
    let signal: AbortSignal | undefined;
    externalSystem.process.mockImplementation(
      (_input: unknown, receivedSignal: AbortSignal) => {
        signal = receivedSignal;
        return new Promise((_resolve, reject) =>
          receivedSignal.addEventListener('abort', () =>
            reject(
              Object.assign(new Error('aborted'), {
                name: 'AbortError',
                code: 'ABORT_ERR',
                cause: receivedSignal.reason,
              }),
            ),
          ),
        );
      },
    );

    await processor.process(event);

    expect(signal?.aborted).toBe(true);
    expect(results.complete).not.toHaveBeenCalled();
    const [, failure] = failureHandler.handle.mock.calls[0];
    expect(failure.name).toBe('TimeoutError');
  });

  it('keeps the name of an AbortError that the timeout did not cause', async () => {
    const cancelled = Object.assign(new Error('aborted'), {
      name: 'AbortError',
      code: 'ABORT_ERR',
    });
    externalSystem.process.mockRejectedValue(cancelled);

    await processor.process(event);

    expect(failureHandler.handle).toHaveBeenCalledWith(event, cancelled);
  });

  it('gives the event up, without calling the external system, when it was taken too many times', async () => {
    failureHandler.hasExceededAttempts.mockReturnValue(true);

    await processor.process(event);

    expect(failureHandler.failExceeded).toHaveBeenCalledWith(event);
    expect(externalSystem.process).not.toHaveBeenCalled();
    expect(results.complete).not.toHaveBeenCalled();
  });

  it('warns, without failing, when the lease was lost and the result is refused', async () => {
    externalSystem.process.mockResolvedValue({ result: 'ok' });
    results.complete.mockResolvedValue(false);

    await expect(processor.process(event)).resolves.toBeUndefined();

    expect(logWarning).toHaveBeenCalledWith(
      'Result of event event-1 not recorded: its lease was lost',
    );
    expect(failureHandler.handle).not.toHaveBeenCalled();
  });

  it('does not reject and does not complete the event when the call fails', async () => {
    externalSystem.process.mockRejectedValue(new Error('boom'));

    await expect(processor.process(event)).resolves.toBeUndefined();

    expect(results.complete).not.toHaveBeenCalled();
    expect(failureHandler.handle).toHaveBeenCalledWith(
      event,
      expect.objectContaining({ message: 'boom' }),
    );
  });

  it('hands the failure to the handler when the answer cannot be recorded', async () => {
    externalSystem.process.mockResolvedValue({ result: 'ok' });
    results.complete.mockRejectedValue(new Error('boom'));

    await expect(processor.process(event)).resolves.toBeUndefined();

    expect(failureHandler.handle).toHaveBeenCalledOnce();
  });
});
