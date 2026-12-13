import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventRecovery } from '../storage/event-recovery.js';
import { EventQueue } from '../storage/event-queue.js';
import { TakenEvent } from '../storage/event.schema.js';
import { EventSelector } from './event-selector.js';

const ORDERING_WINDOW = 2000;
const LEASE_DURATION = 30000;
const NOW = new Date('2026-12-12T10:00:10Z');

function takenEvent(patientId: string): TakenEvent {
  return {
    _id: `event-of-${patientId}`,
    patientId,
    type: 'heart-rate',
    data: {},
    ts: NOW,
    receivedAt: NOW,
    duplicates: 0,
    status: 'processing',
    attempts: 1,
    leaseToken: 'token',
    leaseExpiresAt: NOW,
  };
}

describe('EventSelector', () => {
  const queue = { findReadyPatients: vi.fn(), takeEarliestOf: vi.fn() };
  const recovery = { retakeExpired: vi.fn() };
  let selector: EventSelector;

  /** Every patient can be taken, unless the test says otherwise. */
  function takeEveryPatient(): void {
    queue.takeEarliestOf.mockImplementation(async (patientId: string) =>
      takenEvent(patientId),
    );
  }

  beforeEach(() => {
    vi.useFakeTimers();
    recovery.retakeExpired.mockResolvedValue(null);
    vi.setSystemTime(NOW);
    const settings = {
      ORDERING_WINDOW_MS: ORDERING_WINDOW,
      LEASE_DURATION_MS: LEASE_DURATION,
    };
    const config = {
      getOrThrow: (name: keyof typeof settings) => settings[name],
    };
    selector = new EventSelector(
      queue as unknown as EventQueue,
      recovery as unknown as EventRecovery,
      config as unknown as ConfigService,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  it('searches for ready patients with the end of the ordering window', async () => {
    queue.findReadyPatients.mockResolvedValue([]);

    await selector.takeNext();

    const windowEnd = new Date(NOW.getTime() - ORDERING_WINDOW);
    expect(queue.findReadyPatients).toHaveBeenCalledWith(
      windowEnd,
      expect.any(Number),
    );
  });

  it('takes from the patients of one search without searching again', async () => {
    queue.findReadyPatients.mockResolvedValue(['p1', 'p2', 'p3']);
    takeEveryPatient();

    const first = await selector.takeNext();
    const second = await selector.takeNext();
    const third = await selector.takeNext();

    expect([first?.patientId, second?.patientId, third?.patientId]).toEqual([
      'p1',
      'p2',
      'p3',
    ]);
    expect(queue.findReadyPatients).toHaveBeenCalledTimes(1);
  });

  it('checks the window again at every take, not only in the search', async () => {
    queue.findReadyPatients.mockResolvedValue(['p1', 'p2']);
    takeEveryPatient();

    await selector.takeNext();
    vi.setSystemTime(new Date(NOW.getTime() + 1000));
    await selector.takeNext();

    const windowEnds = queue.takeEarliestOf.mock.calls.map(
      ([, arrivedBefore]) => arrivedBefore.getTime(),
    );
    expect(windowEnds).toEqual([
      NOW.getTime() - ORDERING_WINDOW,
      NOW.getTime() - ORDERING_WINDOW + 1000,
    ]);
  });

  it('goes on with the next patient when one cannot be taken', async () => {
    queue.findReadyPatients.mockResolvedValue(['busy', 'p2']);
    queue.takeEarliestOf.mockImplementation(async (patientId: string) =>
      patientId === 'busy' ? null : takenEvent(patientId),
    );

    const event = await selector.takeNext();

    expect(event?.patientId).toBe('p2');
  });

  it('searches again when every known patient failed, but only once per call', async () => {
    queue.findReadyPatients
      .mockResolvedValueOnce(['p1'])
      .mockResolvedValueOnce(['p2'])
      .mockResolvedValue(['p3']);
    queue.takeEarliestOf.mockResolvedValue(null);

    const event = await selector.takeNext();

    expect(event).toBeNull();
    expect(queue.findReadyPatients).toHaveBeenCalledTimes(1);
    expect(queue.takeEarliestOf).toHaveBeenCalledTimes(1);

    await selector.takeNext();

    expect(queue.findReadyPatients).toHaveBeenCalledTimes(2);
  });

  it('returns nothing when no patient is ready', async () => {
    queue.findReadyPatients.mockResolvedValue([]);

    await expect(selector.takeNext()).resolves.toBeNull();
    expect(queue.takeEarliestOf).not.toHaveBeenCalled();
  });

  it('gives every take a lease of its own that lasts the configured time', async () => {
    queue.findReadyPatients.mockResolvedValue(['p1', 'p2']);
    takeEveryPatient();

    await selector.takeNext();
    await selector.takeNext();

    const leases = queue.takeEarliestOf.mock.calls.map(([, , lease]) => lease);
    expect(leases[0].expiresAt).toEqual(
      new Date(NOW.getTime() + LEASE_DURATION),
    );
    expect(leases[0].token).not.toBe(leases[1].token);
  });

  it('retakes an abandoned event before looking at pending ones', async () => {
    const abandoned = takenEvent('p9');
    recovery.retakeExpired.mockResolvedValue(abandoned);

    const event = await selector.takeNext();

    expect(event).toBe(abandoned);
    expect(queue.findReadyPatients).not.toHaveBeenCalled();
    expect(queue.takeEarliestOf).not.toHaveBeenCalled();
  });

  it('asks for the lease duration when it retakes an event', async () => {
    queue.findReadyPatients.mockResolvedValue([]);

    await selector.takeNext();

    expect(recovery.retakeExpired).toHaveBeenCalledWith({
      token: expect.any(String),
      expiresAt: new Date(NOW.getTime() + LEASE_DURATION),
    });
  });
});
