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

  it('reports a lost lease', async () => {
    model.updateOne.mockResolvedValue({ matchedCount: 0 });

    await expect(
      failures.scheduleRetry('event-1', 'old-token', 'ExternalError', retryAt),
    ).resolves.toBe(false);
  });
});
