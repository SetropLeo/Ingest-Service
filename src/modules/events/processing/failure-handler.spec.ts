import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventFailures } from '../storage/event-failures.js';
import { TakenEvent } from '../storage/event.schema.js';
import { FailureHandler } from './failure-handler.js';

const NOW = new Date('2026-12-12T10:00:00Z');
const FIRST_DELAY = 5000;

function takenEvent(attempts: number): TakenEvent {
  return {
    _id: 'event-1',
    patientId: 'p-secret-1',
    type: 'heart-rate',
    data: { bpm: 72 },
    ts: NOW,
    receivedAt: NOW,
    duplicates: 0,
    status: 'processing',
    attempts,
    leaseToken: 'token-1',
    leaseExpiresAt: NOW,
  };
}

describe('FailureHandler', () => {
  const failures = { scheduleRetry: vi.fn() };
  const config = { getOrThrow: () => FIRST_DELAY };
  const handler = new FailureHandler(
    failures as unknown as EventFailures,
    config as unknown as ConfigService,
  );
  const logError = vi.spyOn(Logger.prototype, 'error');
  const logWarning = vi.spyOn(Logger.prototype, 'warn');

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: NOW });
    logError.mockImplementation(() => undefined);
    logWarning.mockImplementation(() => undefined);
    failures.scheduleRetry.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('schedules the retry after the first delay, keeping only the error name', async () => {
    const error = Object.assign(new Error('failed for patient p-secret-1'), {
      name: 'ExternalError',
    });

    await handler.handle(takenEvent(1), error);

    expect(failures.scheduleRetry).toHaveBeenCalledWith(
      'event-1',
      'token-1',
      'ExternalError',
      new Date(NOW.getTime() + FIRST_DELAY),
    );
  });

  it('waits longer at each attempt', async () => {
    await handler.handle(takenEvent(3), new Error('boom'));

    const [, , , retryAt] = failures.scheduleRetry.mock.calls[0];
    expect(retryAt).toEqual(new Date(NOW.getTime() + 4 * FIRST_DELAY));
  });

  it('logs the id, the name and the code of the failure, and nothing else', async () => {
    const error = Object.assign(new Error('failed for patient p-secret-1'), {
      name: 'ExternalError',
      code: 503,
    });

    await handler.handle(takenEvent(1), error);

    expect(logError).toHaveBeenCalledWith(
      'Failed to process event event-1: ExternalError (code: 503)',
    );
  });

  it('warns when the lease was lost and the retry was not scheduled', async () => {
    failures.scheduleRetry.mockResolvedValue(false);

    await handler.handle(takenEvent(1), new Error('boom'));

    expect(logWarning).toHaveBeenCalledWith(
      'Retry of event event-1 not scheduled: its lease was lost',
    );
  });

  it('does not reject when the retry cannot be written, and logs it', async () => {
    failures.scheduleRetry.mockRejectedValue(new Error('db down'));

    await expect(
      handler.handle(takenEvent(1), new Error('boom')),
    ).resolves.toBeUndefined();

    expect(logError).toHaveBeenCalledWith(
      'Failed to schedule the retry of event event-1: Error (code: none)',
    );
  });
});
