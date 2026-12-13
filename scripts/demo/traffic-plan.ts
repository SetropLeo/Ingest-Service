import { type DemoEvent, type Notation, writeBody } from './event-body.ts';
import { createRandom, type Random } from './random.ts';
import { type DemoOptions } from './options.ts';

/** Why a request is sent. */
export type SendKind =
  | 'original'
  | 'late'
  | 'duplicate-same-moment'
  | 'duplicate-later'
  | 'duplicate-other-key-order';

/** One request the sender makes. */
export interface PlannedSend {
  /** Names the event, so the copies of it can be told from other events. */
  eventKey: string;
  kind: SendKind;
  /** Moment of the request, in milliseconds after the load starts. */
  sendAtMilliseconds: number;
  body: string;
}

/** Everything the sender will do, decided before it starts. */
export interface TrafficPlan {
  sends: PlannedSend[];
  uniqueEvents: number;
  /** Events sent long after the newer events of their patient. They must end flagged. */
  lateEventKeys: string[];
  loadDurationInMilliseconds: number;
}

const FIRST_EVENT_INSTANT = Date.UTC(2026, 11, 12, 10, 0, 0);
const MINUTE = 60_000;
/** Space between the sends of one burst. A whole burst fits in the ordering window. */
const BURST_STEP = 300;
/** Room a burst needs after its start, with up to 5 events. */
const BURST_SPAN = 5 * BURST_STEP;
const DUPLICATE_SHARE = 0.1;
const LATE_SHARE = 0.005;
const LATE_DELAY = 60_000;
const MIN_EVENTS_FOR_LATE = 3;

interface Burst {
  patientId: string;
  startsAt: number;
  eventCount: number;
}

/**
 * Plans the traffic of the whole demo.
 *
 * Each patient sends one burst of events per minute, like a device that
 * uploads what it collected, so the events of a patient wait for each other
 * and two instances compete for them. Inside a burst the events are sent in a
 * random order, inside the ordering window. A few of them are sent very late,
 * about 10% are sent again, some at the same moment, some later and some
 * written another way.
 *
 * @param options - Duration, rate, patients and seed.
 * @returns The sends, sorted by moment.
 */
export function buildTrafficPlan(options: DemoOptions): TrafficPlan {
  const random = createRandom(options.seed);
  const loadDuration = options.minutes * MINUTE;
  const bursts = planBursts(options, loadDuration, random);
  const lateBursts = chooseLateBursts(bursts, loadDuration, random);
  const sends: PlannedSend[] = [];
  const lateEventKeys: string[] = [];
  let sequence = 0;

  for (const burst of bursts) {
    const isLateBurst = lateBursts.has(burst);
    const planned = planBurstSends(burst, sequence, isLateBurst, random);

    sends.push(...planned.sends);
    sequence += burst.eventCount;
    if (planned.lateEventKey !== null) {
      lateEventKeys.push(planned.lateEventKey);
    }
  }

  sends.sort((a, b) => a.sendAtMilliseconds - b.sendAtMilliseconds);

  return {
    sends,
    uniqueEvents: sequence,
    lateEventKeys,
    loadDurationInMilliseconds: loadDuration,
  };
}

/**
 * Plans the sends of one burst: its events in a random order, a repeat for
 * some of them, and, in a late burst, the earliest event sent very late.
 *
 * @param burst - The burst of one patient.
 * @param firstSequence - Number of the first event of the burst among all events.
 * @param isLateBurst - Whether the earliest event of the burst is sent late.
 * @param random - Source of the choices.
 * @returns The sends, and the key of the late event, or `null` when there is none.
 */
function planBurstSends(
  burst: Burst,
  firstSequence: number,
  isLateBurst: boolean,
  random: Random,
): { sends: PlannedSend[]; lateEventKey: string | null } {
  const events = createBurstEvents(burst, firstSequence);
  const slots = random.shuffle(events.map((_event, index) => index));
  const sends: PlannedSend[] = [];
  let lateEventKey: string | null = null;

  events.forEach((event, position) => {
    const eventKey = `${burst.patientId}#${firstSequence + position}`;
    const isLate = isLateBurst && position === 0;
    const sendAt = burst.startsAt + slots[position] * BURST_STEP;

    if (isLate) {
      lateEventKey = eventKey;
      sends.push(createSend(eventKey, 'late', sendAt + LATE_DELAY, event));
      return;
    }

    sends.push(createSend(eventKey, 'original', sendAt, event));
    sends.push(...planDuplicates(eventKey, sendAt, event, random));
  });

  return { sends, lateEventKey };
}

function planBursts(
  options: DemoOptions,
  loadDuration: number,
  random: Random,
): Burst[] {
  const minutes = Math.ceil(options.minutes);
  const slotLength = loadDuration / minutes;
  const totalEvents = Math.round(options.rate * options.minutes);
  const burstCount = options.patients * minutes;
  const eventsPerBurst = Math.floor(totalEvents / burstCount);
  const burstsWithOneMore = totalEvents - eventsPerBurst * burstCount;
  const bursts: Burst[] = [];

  for (let minute = 0; minute < minutes; minute++) {
    for (let patient = 0; patient < options.patients; patient++) {
      const burstNumber = minute * options.patients + patient;
      const hasOneMore = burstNumber < burstsWithOneMore;
      const eventCount = eventsPerBurst + (hasOneMore ? 1 : 0);
      const latestStart = Math.max(1, slotLength - BURST_SPAN);
      const startsAt = minute * slotLength + random.integer(0, latestStart);

      bursts.push({ patientId: `patient-${patient}`, startsAt, eventCount });
    }
  }

  return bursts.filter((burst) => burst.eventCount > 0);
}

function chooseLateBursts(
  bursts: Burst[],
  loadDuration: number,
  random: Random,
): Set<Burst> {
  const canBeLate = (burst: Burst) =>
    burst.eventCount >= MIN_EVENTS_FOR_LATE &&
    burst.startsAt + LATE_DELAY < loadDuration;
  const candidates = bursts.filter(canBeLate);
  const totalEvents = bursts.reduce((sum, burst) => sum + burst.eventCount, 0);
  const wanted = Math.max(1, Math.round(totalEvents * LATE_SHARE));
  const chosen = random.shuffle(candidates).slice(0, wanted);

  return new Set(chosen);
}

function createBurstEvents(burst: Burst, firstSequence: number): DemoEvent[] {
  return Array.from({ length: burst.eventCount }, (_unused, index) => {
    const sequence = firstSequence + index;

    return {
      patientId: burst.patientId,
      type: 'heart-rate',
      data: {
        bpm: 55 + (sequence % 40),
        device: {
          id: `device-${burst.patientId}`,
          battery: 100 - (sequence % 90),
        },
        sequence,
      },
      tsInMilliseconds:
        FIRST_EVENT_INSTANT + burst.startsAt + index * BURST_STEP,
    };
  });
}

function planDuplicates(
  eventKey: string,
  sendAt: number,
  event: DemoEvent,
  random: Random,
): PlannedSend[] {
  if (!random.chance(DUPLICATE_SHARE)) {
    return [];
  }

  const kinds: SendKind[] = [
    'duplicate-same-moment',
    'duplicate-later',
    'duplicate-other-key-order',
  ];
  const kind = kinds[random.integer(0, kinds.length)];

  if (kind === 'duplicate-same-moment') {
    const copies = random.integer(1, 3);
    return Array.from({ length: copies }, () =>
      createSend(eventKey, kind, sendAt, event),
    );
  }

  if (kind === 'duplicate-later') {
    const later = sendAt + random.integer(1000, 25_000);
    return [createSend(eventKey, kind, later, event)];
  }

  const soon = sendAt + random.integer(0, 3000);
  return [createSend(eventKey, kind, soon, event, 'other-key-order')];
}

function createSend(
  eventKey: string,
  kind: SendKind,
  sendAtMilliseconds: number,
  event: DemoEvent,
  notation: Notation = 'usual',
): PlannedSend {
  return {
    eventKey,
    kind,
    sendAtMilliseconds,
    body: writeBody(event, notation),
  };
}
