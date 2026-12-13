import { Model } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventQueue } from './event-queue.js';
import { Event } from './event.schema.js';

const ARRIVED_BEFORE = new Date('2026-12-12T10:00:00Z');
const LEASE = { token: 'token-1', expiresAt: new Date('2026-12-12T10:00:30Z') };

/** Stands in for a Mongoose query, which is built step by step and ends in `lean`. */
function query(result: unknown) {
  const steps = {
    sort: () => steps,
    select: () => steps,
    hint: () => steps,
    lean: () =>
      result instanceof Error
        ? Promise.reject(result)
        : Promise.resolve(result),
  };
  return steps;
}

describe('EventQueue', () => {
  const model = {
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    exists: vi.fn(),
    find: vi.fn(),
    aggregate: vi.fn(),
  };
  const queue = new EventQueue(model as unknown as Model<Event>);
  const duplicateKeyError = Object.assign(new Error('E11000'), { code: 11000 });

  beforeEach(() => {
    vi.resetAllMocks();
    model.findOne.mockReturnValue(query({ _id: 'event-1' }));
    model.exists.mockResolvedValue({ _id: 'event-1' });
    model.findOneAndUpdate.mockReturnValue(query({ _id: 'event-1' }));
  });

  describe('findReadyPatients', () => {
    it('leaves out the patients with an event processing or failed', async () => {
      model.find.mockReturnValue(
        query([{ patientId: 'p-processing' }, { patientId: 'p-failed' }]),
      );
      model.aggregate.mockResolvedValue([{ _id: 'p1' }]);

      const patients = await queue.findReadyPatients(ARRIVED_BEFORE, 10);

      expect(model.find).toHaveBeenCalledWith({
        status: { $in: ['processing', 'failed'] },
      });
      const [pipeline] = model.aggregate.mock.calls[0];
      expect(pipeline[0].$match.patientId.$nin).toEqual([
        'p-processing',
        'p-failed',
      ]);
      expect(patients).toEqual(['p1']);
    });
  });

  describe('takeEarliestOf', () => {
    it('takes the earliest event only while it is still pending', async () => {
      await queue.takeEarliestOf('p1', ARRIVED_BEFORE, LEASE);

      expect(model.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: 'event-1', status: 'pending' },
        {
          $set: {
            status: 'processing',
            startedAt: expect.any(Date),
            leaseToken: 'token-1',
            leaseExpiresAt: LEASE.expiresAt,
          },
          $inc: { attempts: 1 },
        },
        { returnDocument: 'after' },
      );
    });

    it('takes nothing when the patient has no pending event', async () => {
      model.findOne.mockReturnValue(query(null));

      const event = await queue.takeEarliestOf('p1', ARRIVED_BEFORE, LEASE);

      expect(event).toBeNull();
      expect(model.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('takes nothing when no pending event of the patient waited long enough', async () => {
      model.exists.mockResolvedValue(null);

      const event = await queue.takeEarliestOf('p1', ARRIVED_BEFORE, LEASE);

      expect(event).toBeNull();
      expect(model.exists).toHaveBeenCalledWith({
        patientId: 'p1',
        status: 'pending',
        receivedAt: { $lte: ARRIVED_BEFORE },
      });
      expect(model.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('returns nothing when another worker took the event first', async () => {
      model.findOneAndUpdate.mockReturnValue(query(null));

      await expect(
        queue.takeEarliestOf('p1', ARRIVED_BEFORE, LEASE),
      ).resolves.toBeNull();
    });

    it('returns nothing, without failing, when the patient became busy', async () => {
      model.findOneAndUpdate.mockReturnValue(query(duplicateKeyError));

      await expect(
        queue.takeEarliestOf('p1', ARRIVED_BEFORE, LEASE),
      ).resolves.toBeNull();
    });

    it('does not hide any other error', async () => {
      const networkError = new Error('connection closed');
      model.findOneAndUpdate.mockReturnValue(query(networkError));

      await expect(
        queue.takeEarliestOf('p1', ARRIVED_BEFORE, LEASE),
      ).rejects.toBe(networkError);
    });
  });
});
