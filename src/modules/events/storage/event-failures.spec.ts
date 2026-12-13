import { Model } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventFailures } from './event-failures.js';
import { Event } from './event.schema.js';

describe('EventFailures', () => {
  const model = { updateOne: vi.fn() };
  const failures = new EventFailures(model as unknown as Model<Event>);
  const retryAt = new Date('2026-12-12T10:00:05Z');

  beforeEach(() => {
    vi.resetAllMocks();
    model.updateOne.mockResolvedValue({ matchedCount: 1 });
  });

  it('expires the lease at the retry time, only for the holder of the lease, keeping the event in processing', async () => {
    const wasScheduled = await failures.scheduleRetry(
      'event-1',
      'token-1',
      'ExternalError',
      retryAt,
    );

    expect(wasScheduled).toBe(true);
    expect(model.updateOne).toHaveBeenCalledWith(
      { _id: 'event-1', status: 'processing', leaseToken: 'token-1' },
      { $set: { leaseExpiresAt: retryAt, lastError: 'ExternalError' } },
    );
  });

  it('marks the event as failed, only for the holder of the lease', async () => {
    const wasMarked = await failures.markFailed(
      'event-1',
      'token-1',
      'ExternalError',
    );

    expect(wasMarked).toBe(true);
    expect(model.updateOne).toHaveBeenCalledWith(
      { _id: 'event-1', status: 'processing', leaseToken: 'token-1' },
      {
        $set: {
          status: 'failed',
          failedAt: expect.any(Date),
          lastError: 'ExternalError',
        },
      },
    );
  });

  it('keeps the earlier error when no error name is given', async () => {
    await failures.markFailed('event-1', 'token-1');

    const [, update] = model.updateOne.mock.calls[0];
    expect(update.$set).not.toHaveProperty('lastError');
  });

  it('reports a lost lease when marking as failed', async () => {
    model.updateOne.mockResolvedValue({ matchedCount: 0 });

    await expect(failures.markFailed('event-1', 'old-token')).resolves.toBe(
      false,
    );
  });

  it('reports a lost lease', async () => {
    model.updateOne.mockResolvedValue({ matchedCount: 0 });

    await expect(
      failures.scheduleRetry('event-1', 'old-token', 'ExternalError', retryAt),
    ).resolves.toBe(false);
  });
});
