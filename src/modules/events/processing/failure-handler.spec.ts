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
  const failures = { scheduleRetry: vi.fn(), markFailed: vi.fn() };
  const MAX_ATTEMPTS = 4;
  const settings = { RETRY_DELAY_MS: FIRST_DELAY, MAX_ATTEMPTS };
  const config = {
    getOrThrow: (name: keyof typeof settings) => settings[name],
  };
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
    failures.markFailed.mockResolvedValue(true);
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

  it('keeps trying until the last attempt', async () => {
    await handler.handle(takenEvent(MAX_ATTEMPTS - 1), new Error('boom'));

    expect(failures.scheduleRetry).toHaveBeenCalledOnce();
    expect(failures.markFailed).not.toHaveBeenCalled();
  });

  it('marks the event as failed after the last attempt, with the error name only', async () => {
    const error = Object.assign(new Error('failed for patient p-secret-1'), {
      name: 'ExternalError',
    });

    await handler.handle(takenEvent(MAX_ATTEMPTS), error);

    expect(failures.markFailed).toHaveBeenCalledWith(
      'event-1',
      'token-1',
      'ExternalError',
    );
    expect(failures.scheduleRetry).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledWith(
      `Event event-1 failed permanently after ${MAX_ATTEMPTS} attempts`,
    );
  });

  it('does not log a permanent failure when the lease was lost', async () => {
    failures.markFailed.mockResolvedValue(false);

    await handler.handle(takenEvent(MAX_ATTEMPTS), new Error('boom'));

    expect(logError).not.toHaveBeenCalledWith(
      expect.stringContaining('failed permanently'),
    );
    expect(logWarning).toHaveBeenCalled();
  });

  it('tells when an event was taken more times than allowed', () => {
    expect(handler.hasExceededAttempts(takenEvent(MAX_ATTEMPTS))).toBe(false);
    expect(handler.hasExceededAttempts(takenEvent(MAX_ATTEMPTS + 1))).toBe(
      true,
    );
  });

  it('marks an event taken too many times as failed, without touching its last error', async () => {
    await handler.failExceeded(takenEvent(MAX_ATTEMPTS + 1));

    expect(failures.markFailed).toHaveBeenCalledWith(
      'event-1',
      'token-1',
      undefined,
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
      'Failure of event event-1 not recorded: its lease was lost',
    );
  });

  it('does not reject when the retry cannot be written, and logs it', async () => {
    failures.scheduleRetry.mockRejectedValue(new Error('db down'));

    await expect(
      handler.handle(takenEvent(1), new Error('boom')),
    ).resolves.toBeUndefined();

    expect(logError).toHaveBeenCalledWith(
      'Failed to record the failure of event event-1: Error (code: none)',
    );
  });
});
