import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExternalSystem } from '../../../infrastructure/external-system/external-system.js';
import { EventResults } from '../storage/event-results.js';
import { TakenEvent } from '../storage/event.schema.js';
import { EventProcessor } from './event-processor.js';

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
  const processor = new EventProcessor(
    externalSystem as unknown as ExternalSystem,
    results as unknown as EventResults,
    config as unknown as ConfigService,
  );
  const logError = vi
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);
  const logWarning = vi
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);

  beforeEach(() => {
    vi.resetAllMocks();
    logError.mockImplementation(() => undefined);
    logWarning.mockImplementation(() => undefined);
    results.complete.mockResolvedValue(true);
    results.findLatestProcessedOf.mockResolvedValue(null);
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
    expect(logError).toHaveBeenCalledWith(
      'Failed to process event event-1: TimeoutError (code: 23)',
    );
  });

  it('keeps the name of an AbortError that the timeout did not cause', async () => {
    const cancelled = Object.assign(new Error('aborted'), {
      name: 'AbortError',
      code: 'ABORT_ERR',
    });
    externalSystem.process.mockRejectedValue(cancelled);

    await processor.process(event);

    expect(logError).toHaveBeenCalledWith(
      'Failed to process event event-1: AbortError (code: ABORT_ERR)',
    );
  });

  it('warns, without failing, when the lease was lost and the result is refused', async () => {
    externalSystem.process.mockResolvedValue({ result: 'ok' });
    results.complete.mockResolvedValue(false);

    await expect(processor.process(event)).resolves.toBeUndefined();

    expect(logWarning).toHaveBeenCalledWith(
      'Result of event event-1 not recorded: its lease was lost',
    );
    expect(logError).not.toHaveBeenCalled();
  });

  it('does not reject and does not complete the event when the call fails', async () => {
    externalSystem.process.mockRejectedValue(new Error('boom'));

    await expect(processor.process(event)).resolves.toBeUndefined();

    expect(results.complete).not.toHaveBeenCalled();
  });

  it('does not reject when the answer cannot be recorded', async () => {
    externalSystem.process.mockResolvedValue({ result: 'ok' });
    results.complete.mockRejectedValue(new Error('boom'));

    await expect(processor.process(event)).resolves.toBeUndefined();
  });

  it('logs the id, the name and the code of a failure, and nothing else', async () => {
    const failure = Object.assign(new Error('failed for patient p-secret-1'), {
      name: 'ExternalError',
      code: 503,
    });
    externalSystem.process.mockRejectedValue(failure);

    await processor.process(event);

    expect(logError).toHaveBeenCalledWith(
      'Failed to process event event-1: ExternalError (code: 503)',
    );
  });
});
