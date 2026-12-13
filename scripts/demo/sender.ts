import { setTimeout as sleep } from 'node:timers/promises';
import { type PlannedSend } from './traffic-plan.ts';

const REQUEST_TIMEOUT = 3000;
const GIVE_UP_AFTER = 120_000;
const LONGEST_PAUSE = 2000;

/** What the sender did and heard, for the checks and the report. */
export interface SenderReport {
  /** Ids the service answered for each event, by event key. */
  idsByEventKey: Map<string, Set<string>>;
  /** Times the service answered `202` for each id. */
  acknowledgementsById: Map<string, number>;
  /** How long each `202` took, in milliseconds. */
  responseTimes: number[];
  /** Requests with no `202`: refused, cut off, or no answer in time. */
  failedAttempts: number;
  /** Sends that never got a `202` before the sender gave up. */
  unacknowledgedSends: PlannedSend[];
}

/** Counters the progress line reads while the sender runs. */
export interface SenderProgress {
  started: number;
  acknowledged: number;
}

/**
 * Sends the plan like a real sender: spreads the requests over the instances,
 * gives each a timeout, and resends what got no `202` to the other instance,
 * pausing longer each time. It gives up only after two minutes, and says so.
 *
 * @param sends - What to send, sorted by moment.
 * @param instanceUrls - Base URLs of the instances.
 * @param progress - Counters this function updates.
 * @returns What happened, once every send is acknowledged or given up.
 */
export async function runSender(
  sends: PlannedSend[],
  instanceUrls: string[],
  progress: SenderProgress,
): Promise<SenderReport> {
  const report = createEmptyReport();
  const startedAt = performance.now();
  const deliveries: Promise<void>[] = [];

  for (const [index, send] of sends.entries()) {
    await waitUntil(startedAt + send.sendAtMilliseconds);
    progress.started += 1;
    deliveries.push(deliver(send, index, instanceUrls, report, progress));
  }

  await Promise.all(deliveries);

  return report;
}

function createEmptyReport(): SenderReport {
  return {
    idsByEventKey: new Map(),
    acknowledgementsById: new Map(),
    responseTimes: [],
    failedAttempts: 0,
    unacknowledgedSends: [],
  };
}

async function waitUntil(moment: number): Promise<void> {
  const remaining = moment - performance.now();

  if (remaining > 2) {
    await sleep(remaining);
  }
}

async function deliver(
  send: PlannedSend,
  sendNumber: number,
  instanceUrls: string[],
  report: SenderReport,
  progress: SenderProgress,
): Promise<void> {
  const giveUpAt = performance.now() + GIVE_UP_AFTER;
  let attempt = 0;

  while (performance.now() < giveUpAt) {
    const instanceUrl =
      instanceUrls[(sendNumber + attempt) % instanceUrls.length];
    const startedAt = performance.now();
    const id = await tryToSend(instanceUrl, send.body);

    if (id !== null) {
      const responseTime = performance.now() - startedAt;
      recordAcknowledgement(report, send, id, responseTime);
      progress.acknowledged += 1;
      return;
    }

    attempt += 1;
    report.failedAttempts += 1;
    await sleep(Math.min(250 * attempt, LONGEST_PAUSE));
  }

  report.unacknowledgedSends.push(send);
}

/** Returns the id from a `202`, or `null` when there was no `202`. */
async function tryToSend(
  instanceUrl: string,
  body: string,
): Promise<string | null> {
  try {
    const response = await fetch(`${instanceUrl}/v1/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
    const answer = (await response.json()) as { id?: string };
    const wasAccepted =
      response.status === 202 && typeof answer.id === 'string';

    return wasAccepted ? (answer.id as string) : null;
  } catch {
    return null;
  }
}

function recordAcknowledgement(
  report: SenderReport,
  send: PlannedSend,
  id: string,
  responseTime: number,
): void {
  const idsOfEvent =
    report.idsByEventKey.get(send.eventKey) ?? new Set<string>();
  idsOfEvent.add(id);
  report.idsByEventKey.set(send.eventKey, idsOfEvent);

  const acknowledgements = report.acknowledgementsById.get(id) ?? 0;
  report.acknowledgementsById.set(id, acknowledgements + 1);
  report.responseTimes.push(responseTime);
}
