/** An event as stored by the service, with the fields the checks read. */
export interface StoredEvent {
  _id: string;
  patientId: string;
  ts: Date;
  status: string;
  attempts: number;
  duplicates: number;
  startedAt?: Date;
  processedAt?: Date;
  outOfOrder?: boolean;
}

/** What the sender knows, to compare with what was stored. */
export interface SenderFacts {
  /** Ids the service answered, with how many `202` each got. */
  acknowledgementsById: Map<string, number>;
  /** Sends that never got a `202`. */
  unacknowledgedSends: number;
  /** Events that were answered with more than one id. */
  eventsWithSeveralIds: number;
  /** Ids of the events sent very late, which must end flagged. */
  lateEventIds: string[];
}

/** One comparison between what was expected and what was observed. */
export interface Check {
  name: string;
  expected: string;
  observed: string;
  passed: boolean;
}

/**
 * Compares the database with what the sender knows. A check that cannot pass
 * silently is the point: each one fails on its own kind of defect.
 *
 * @param facts - What the sender knows.
 * @param stored - Every event in the database.
 * @returns The checks, in the order they are shown.
 */
export function verify(facts: SenderFacts, stored: StoredEvent[]): Check[] {
  return [
    checkNothingGivenUp(facts),
    checkSameEventSameId(facts),
    checkStored(facts, stored),
    checkProcessed(facts, stored),
    checkNoneFailed(stored),
    checkDuplicatesAbsorbed(facts, stored),
    checkNoOverlap(stored),
    checkNoUnflaggedDisorder(stored),
    checkNoFlagWithoutReason(stored),
    checkLateEventsFlagged(facts, stored),
    checkRecoveredAfterCrash(stored),
  ];
}

function checkNothingGivenUp(facts: SenderFacts): Check {
  return {
    name: 'Sends the sender gave up on',
    expected: '0',
    observed: String(facts.unacknowledgedSends),
    passed: facts.unacknowledgedSends === 0,
  };
}

function checkSameEventSameId(facts: SenderFacts): Check {
  return {
    name: 'Events answered with different ids',
    expected: '0',
    observed: String(facts.eventsWithSeveralIds),
    passed: facts.eventsWithSeveralIds === 0,
  };
}

/** One document per event: no event lost, none extra, none twice. */
function checkStored(facts: SenderFacts, stored: StoredEvent[]): Check {
  const acknowledgedIds = new Set(facts.acknowledgementsById.keys());
  const storedIds = new Set(stored.map((event) => event._id));
  const missing = [...acknowledgedIds].filter(
    (id) => !storedIds.has(id),
  ).length;
  const extra = [...storedIds].filter((id) => !acknowledgedIds.has(id)).length;
  const isExact =
    missing === 0 && extra === 0 && stored.length === storedIds.size;
  const detail = isExact ? '' : ` (${missing} missing, ${extra} extra)`;

  return {
    name: 'Events stored, one document each',
    expected: String(acknowledgedIds.size),
    observed: `${stored.length}${detail}`,
    passed: isExact,
  };
}

function checkProcessed(facts: SenderFacts, stored: StoredEvent[]): Check {
  const processed = stored.filter(
    (event) => event.status === 'processed',
  ).length;
  const expected = facts.acknowledgementsById.size;

  return {
    name: 'Events processed',
    expected: String(expected),
    observed: String(processed),
    passed: processed === expected,
  };
}

function checkNoneFailed(stored: StoredEvent[]): Check {
  const failed = stored.filter((event) => event.status === 'failed').length;

  return {
    name: 'Events failed',
    expected: '0',
    observed: String(failed),
    passed: failed === 0,
  };
}

/**
 * Every extra `202` of an event was a repeat that the service counted. A send
 * with no answer may also have been stored and counted, so the service can
 * have counted more than the sender knows, never fewer.
 */
function checkDuplicatesAbsorbed(
  facts: SenderFacts,
  stored: StoredEvent[],
): Check {
  const acknowledgedRepeats = [...facts.acknowledgementsById.values()].reduce(
    (sum, acknowledgements) => sum + (acknowledgements - 1),
    0,
  );
  const counted = stored.reduce((sum, event) => sum + event.duplicates, 0);

  return {
    name: 'Duplicates absorbed',
    expected: `at least ${acknowledgedRepeats}`,
    observed: String(counted),
    passed: counted >= acknowledgedRepeats,
  };
}

/** Two events of a patient overlap when one starts before the one before it ends. */
function checkNoOverlap(stored: StoredEvent[]): Check {
  const overlaps = groupByPatient(stored)
    .map((events) => countOverlaps(events))
    .reduce((sum, count) => sum + count, 0);

  return {
    name: 'Two events of one patient at the same time',
    expected: '0',
    observed: String(overlaps),
    passed: overlaps === 0,
  };
}

function checkNoUnflaggedDisorder(stored: StoredEvent[]): Check {
  const unflagged = findDisorder(stored).filter(
    (event) => event.shouldBeFlagged && !event.isFlagged,
  ).length;

  return {
    name: 'Out of order without the flag',
    expected: '0',
    observed: String(unflagged),
    passed: unflagged === 0,
  };
}

function checkNoFlagWithoutReason(stored: StoredEvent[]): Check {
  const flaggedWithoutReason = findDisorder(stored).filter(
    (event) => !event.shouldBeFlagged && event.isFlagged,
  ).length;

  return {
    name: 'Flagged out of order without reason',
    expected: '0',
    observed: String(flaggedWithoutReason),
    passed: flaggedWithoutReason === 0,
  };
}

function checkLateEventsFlagged(
  facts: SenderFacts,
  stored: StoredEvent[],
): Check {
  const lateIds = new Set(facts.lateEventIds);
  const flaggedLate = stored.filter(
    (event) => lateIds.has(event._id) && event.outOfOrder === true,
  ).length;

  return {
    name: 'Very late events flagged',
    expected: String(lateIds.size),
    observed: String(flaggedLate),
    passed: flaggedLate === lateIds.size,
  };
}

/** Without a recovered event, the crash proved nothing. */
function checkRecoveredAfterCrash(stored: StoredEvent[]): Check {
  const recovered = stored.filter((event) => event.attempts > 1).length;

  return {
    name: 'Events recovered after the crash',
    expected: 'more than 0',
    observed: String(recovered),
    passed: recovered > 0,
  };
}

function groupByPatient(stored: StoredEvent[]): StoredEvent[][] {
  const groups = new Map<string, StoredEvent[]>();

  for (const event of stored) {
    const group = groups.get(event.patientId) ?? [];
    group.push(event);
    groups.set(event.patientId, group);
  }

  return [...groups.values()];
}

function countOverlaps(events: StoredEvent[]): number {
  const withTimes = events.filter(
    (event) => event.startedAt !== undefined && event.processedAt !== undefined,
  );
  const byStart = withTimes.sort(
    (a, b) => a.startedAt!.getTime() - b.startedAt!.getTime(),
  );
  let overlaps = 0;

  for (let index = 1; index < byStart.length; index++) {
    const previousEnd = byStart[index - 1].processedAt!.getTime();
    const start = byStart[index].startedAt!.getTime();

    if (start < previousEnd) {
      overlaps += 1;
    }
  }

  return overlaps;
}

interface DisorderVerdict {
  isFlagged: boolean;
  shouldBeFlagged: boolean;
}

/**
 * Replays each patient in the order its events finished. An event should be
 * flagged when an event that comes after it, by `ts` and then by id, had
 * already finished.
 */
function findDisorder(stored: StoredEvent[]): DisorderVerdict[] {
  const verdicts: DisorderVerdict[] = [];

  for (const events of groupByPatient(stored)) {
    const processed = events.filter(
      (event) =>
        event.status === 'processed' && event.processedAt !== undefined,
    );
    const inFinishingOrder = processed.sort(
      (a, b) => a.processedAt!.getTime() - b.processedAt!.getTime(),
    );
    let latest: StoredEvent | null = null;

    for (const event of inFinishingOrder) {
      const shouldBeFlagged = latest !== null && comesAfter(latest, event);

      verdicts.push({ isFlagged: event.outOfOrder === true, shouldBeFlagged });
      latest = latest !== null && comesAfter(latest, event) ? latest : event;
    }
  }

  return verdicts;
}

function comesAfter(event: StoredEvent, other: StoredEvent): boolean {
  const eventTime = event.ts.getTime();
  const otherTime = other.ts.getTime();

  if (eventTime !== otherTime) {
    return eventTime > otherTime;
  }

  return event._id > other._id;
}
