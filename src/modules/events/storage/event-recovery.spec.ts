import { Model } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventRecovery } from './event-recovery.js';
import { Event } from './event.schema.js';

const LEASE = { token: 'token-2', expiresAt: new Date('2026-12-12T10:01:00Z') };

describe('EventRecovery', () => {
  const lean = vi.fn();
  const model = { findOneAndUpdate: vi.fn() };
  const recovery = new EventRecovery(model as unknown as Model<Event>);

  beforeEach(() => {
    vi.resetAllMocks();
    model.findOneAndUpdate.mockReturnValue({ lean });
    lean.mockResolvedValue({ _id: 'event-1' });
  });

  it('replaces the lease of the longest expired event, keeping it in processing', async () => {
    await recovery.retakeExpired(LEASE);

    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      { status: 'processing', leaseExpiresAt: { $lt: expect.any(Date) } },
      {
        $set: {
          startedAt: expect.any(Date),
          leaseToken: 'token-2',
          leaseExpiresAt: LEASE.expiresAt,
        },
        $inc: { attempts: 1 },
      },
      { sort: { leaseExpiresAt: 1 }, returnDocument: 'after' },
    );
  });

  it('returns nothing when no lease has expired', async () => {
    lean.mockResolvedValue(null);

    await expect(recovery.retakeExpired(LEASE)).resolves.toBeNull();
  });
});
