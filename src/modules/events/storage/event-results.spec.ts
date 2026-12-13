import { Model } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventResults } from './event-results.js';
import { Event } from './event.schema.js';

describe('EventResults', () => {
  const model = { updateOne: vi.fn() };
  const results = new EventResults(model as unknown as Model<Event>);

  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('complete', () => {
    it('matches the event only while it is processing under the same lease', async () => {
      model.updateOne.mockResolvedValue({ matchedCount: 1 });

      await results.complete('event-1', 'token-1', { result: 'ok' }, false);

      expect(model.updateOne).toHaveBeenCalledWith(
        { _id: 'event-1', status: 'processing', leaseToken: 'token-1' },
        {
          $set: {
            status: 'processed',
            processedAt: expect.any(Date),
            outcome: { result: 'ok' },
            outOfOrder: false,
          },
        },
      );
    });

    it('tells that the result was recorded', async () => {
      model.updateOne.mockResolvedValue({ matchedCount: 1 });

      const recorded = await results.complete('e', 't', {}, false);

      expect(recorded).toBe(true);
    });

    it('tells that the result was refused when the lease is no longer the caller', async () => {
      model.updateOne.mockResolvedValue({ matchedCount: 0 });

      const recorded = await results.complete('e', 't', {}, false);

      expect(recorded).toBe(false);
    });
  });
});
