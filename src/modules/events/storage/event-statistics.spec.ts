import { Model } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventStatistics } from './event-statistics.js';
import { Event } from './event.schema.js';

/** Stands in for a Mongoose query, which is built step by step and ends in `lean`. */
function query(result: unknown) {
  const steps = {
    sort: () => steps,
    select: () => steps,
    hint: vi.fn(() => steps),
    lean: () => Promise.resolve(result),
  };
  return steps;
}

describe('EventStatistics', () => {
  const model = { countDocuments: vi.fn(), findOne: vi.fn() };
  const statistics = new EventStatistics(model as unknown as Model<Event>);
  const arrival = new Date('2026-12-12T10:00:00Z');

  beforeEach(() => {
    vi.resetAllMocks();
    model.countDocuments.mockImplementation(
      async (filter: { status: string }) =>
        ({ pending: 5, processing: 2, failed: 1 })[filter.status],
    );
    model.findOne.mockReturnValue(query({ receivedAt: arrival }));
  });

  it('counts each state through its own index, never the processed events', async () => {
    const counts = await statistics.readQueue();

    expect(counts).toEqual({
      pending: 5,
      processing: 2,
      failed: 1,
      oldestPendingReceivedAt: arrival,
    });
    expect(model.countDocuments.mock.calls).toEqual([
      [{ status: 'pending' }, { hint: 'pending_by_arrival' }],
      [{ status: 'processing' }, { hint: 'processing_by_lease_expiry' }],
      [{ status: 'failed' }, { hint: 'one_busy_event_per_patient' }],
    ]);
  });

  it('finds the oldest pending event through the arrival index', async () => {
    const pendingQuery = query({ receivedAt: arrival });
    model.findOne.mockReturnValue(pendingQuery);

    await statistics.readQueue();

    expect(model.findOne).toHaveBeenCalledWith({ status: 'pending' });
    expect(pendingQuery.hint).toHaveBeenCalledWith('pending_by_arrival');
  });

  it('has no oldest arrival when nothing is pending', async () => {
    model.findOne.mockReturnValue(query(null));

    const counts = await statistics.readQueue();

    expect(counts.oldestPendingReceivedAt).toBeNull();
  });
});
