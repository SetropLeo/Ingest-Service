import { describe, expect, it } from 'vitest';
import {
  verify,
  type Check,
  type SenderFacts,
  type StoredEvent,
} from './verification.ts';

const BASE = Date.UTC(2026, 11, 12, 10, 0, 0);
const at = (seconds: number) => new Date(BASE + seconds * 1000);

/** A processed event of a patient that ran from `start` to `end` seconds. */
function event(
  id: string,
  patientId: string,
  tsSeconds: number,
  start: number,
  end: number,
  extra: Partial<StoredEvent> = {},
): StoredEvent {
  return {
    _id: id,
    patientId,
    ts: at(tsSeconds),
    status: 'processed',
    attempts: 1,
    duplicates: 0,
    startedAt: at(start),
    processedAt: at(end),
    outOfOrder: false,
    ...extra,
  };
}

function factsFor(
  stored: StoredEvent[],
  extra: Partial<SenderFacts> = {},
): SenderFacts {
  return {
    acknowledgementsById: new Map(stored.map((item) => [item._id, 1])),
    unacknowledgedSends: 0,
    eventsWithSeveralIds: 0,
    lateEventIds: [],
    ...extra,
  };
}

/** Events of two patients, in order, one at a time, one of them recovered. */
function healthyEvents(): StoredEvent[] {
  return [
    event('a1', 'p1', 1, 10, 15),
    event('a2', 'p1', 2, 15, 20, { attempts: 2 }),
    event('b1', 'p2', 1, 10, 15),
    event('b2', 'p2', 2, 16, 21),
  ];
}

function failedChecks(checks: Check[]): string[] {
  return checks.filter((check) => !check.passed).map((check) => check.name);
}

describe('verify', () => {
  it('passes when the database matches what the sender knows', () => {
    const stored = healthyEvents();

    const checks = verify(factsFor(stored), stored);

    expect(failedChecks(checks)).toEqual([]);
  });

  it('catches a lost event', () => {
    const stored = healthyEvents();
    const facts = factsFor(stored);

    const checks = verify(facts, stored.slice(1));

    expect(failedChecks(checks)).toEqual(
      expect.arrayContaining([
        'Events stored, one document each',
        'Events processed',
      ]),
    );
  });

  it('catches an event that was stored but never acknowledged', () => {
    const stored = healthyEvents();
    const facts = factsFor(stored.slice(1));

    const checks = verify(facts, stored);

    expect(failedChecks(checks)).toContain('Events stored, one document each');
  });

  it('catches an event that was not processed', () => {
    const stored = healthyEvents();
    stored[3] = { ...stored[3], status: 'pending' };

    const checks = verify(factsFor(stored), stored);

    expect(failedChecks(checks)).toContain('Events processed');
  });

  it('catches an event that failed', () => {
    const stored = healthyEvents();
    stored[3] = { ...stored[3], status: 'failed' };

    const checks = verify(factsFor(stored), stored);

    expect(failedChecks(checks)).toContain('Events failed');
  });

  it('catches two events of one patient running at the same time', () => {
    const stored = healthyEvents();
    stored[1] = event('a2', 'p1', 2, 12, 17, { attempts: 2 });

    const checks = verify(factsFor(stored), stored);

    expect(failedChecks(checks)).toEqual([
      'Two events of one patient at the same time',
    ]);
  });

  it('catches an event processed after a newer one and not flagged', () => {
    const stored = [
      event('a2', 'p1', 2, 10, 15),
      event('a1', 'p1', 1, 15, 20, { attempts: 2, outOfOrder: false }),
    ];

    const checks = verify(factsFor(stored), stored);

    expect(failedChecks(checks)).toEqual(['Out of order without the flag']);
  });

  it('accepts an event processed after a newer one when it is flagged', () => {
    const stored = [
      event('a2', 'p1', 2, 10, 15),
      event('a1', 'p1', 1, 15, 20, { attempts: 2, outOfOrder: true }),
    ];

    const checks = verify(factsFor(stored), stored);

    expect(failedChecks(checks)).toEqual([]);
  });

  it('catches an event flagged without a newer one before it', () => {
    const stored = healthyEvents();
    stored[1] = { ...stored[1], outOfOrder: true };

    const checks = verify(factsFor(stored), stored);

    expect(failedChecks(checks)).toEqual([
      'Flagged out of order without reason',
    ]);
  });

  it('breaks a tie of ts by the id, like the service', () => {
    const stored = [
      event('b', 'p1', 1, 10, 15),
      event('a', 'p1', 1, 15, 20, { attempts: 2, outOfOrder: true }),
    ];

    const checks = verify(factsFor(stored), stored);

    expect(failedChecks(checks)).toEqual([]);
  });

  it('catches a very late event that ended without the flag', () => {
    const stored = healthyEvents();
    const facts = factsFor(stored, { lateEventIds: ['a1'] });

    const checks = verify(facts, stored);

    expect(failedChecks(checks)).toEqual(['Very late events flagged']);
  });

  it('catches a crash that recovered nothing', () => {
    const stored = healthyEvents().map((item) => ({ ...item, attempts: 1 }));

    const checks = verify(factsFor(stored), stored);

    expect(failedChecks(checks)).toEqual(['Events recovered after the crash']);
  });

  it('catches fewer duplicates counted than the sender saw acknowledged', () => {
    const stored = healthyEvents();
    const facts = factsFor(stored, {
      acknowledgementsById: new Map(stored.map((item) => [item._id, 2])),
    });

    const checks = verify(facts, stored);

    expect(failedChecks(checks)).toEqual(['Duplicates absorbed']);
  });

  it('accepts more duplicates counted than the sender saw, because an unanswered send may be stored', () => {
    const stored = healthyEvents();
    stored[0] = { ...stored[0], duplicates: 3 };

    const checks = verify(factsFor(stored), stored);

    expect(failedChecks(checks)).toEqual([]);
  });

  it('catches a send that was given up and an event answered with two ids', () => {
    const stored = healthyEvents();
    const facts = factsFor(stored, {
      unacknowledgedSends: 1,
      eventsWithSeveralIds: 1,
    });

    const checks = verify(facts, stored);

    expect(failedChecks(checks)).toEqual([
      'Sends the sender gave up on',
      'Events answered with different ids',
    ]);
  });
});
