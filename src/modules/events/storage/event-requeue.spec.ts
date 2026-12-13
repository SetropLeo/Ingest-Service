import { Model } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventRequeue } from './event-requeue.js';
import { Event } from './event.schema.js';

describe('EventRequeue', () => {
  const lean = vi.fn();
  const model = { findOneAndUpdate: vi.fn(), exists: vi.fn() };
  const requeue = new EventRequeue(model as unknown as Model<Event>);

  beforeEach(() => {
    vi.resetAllMocks();
    model.findOneAndUpdate.mockReturnValue({
      select: () => ({ lean }),
    });
  });

  it('puts the event back to pending, only while it is failed, and clears what the failure left', async () => {
    lean.mockResolvedValue({ _id: 'event-1' });

    const result = await requeue.requeueFailed('event-1');

    expect(result).toBe('requeued');
    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'event-1', status: 'failed' },
      {
        $set: { status: 'pending', attempts: 0 },
        $unset: {
          lastError: '',
          failedAt: '',
          startedAt: '',
          leaseToken: '',
          leaseExpiresAt: '',
        },
      },
    );
  });

  it('tells an event in another state from an unknown one', async () => {
    lean.mockResolvedValue(null);
    model.exists.mockResolvedValueOnce({ _id: 'event-1' });
    model.exists.mockResolvedValueOnce(null);

    await expect(requeue.requeueFailed('event-1')).resolves.toBe('not-failed');
    await expect(requeue.requeueFailed('event-2')).resolves.toBe('not-found');
  });
});
