import { setTimeout as sleep } from 'node:timers/promises';
import { type DemoDatabase } from './database.ts';

const LOOK_EVERY = 1000;

/**
 * Waits until nothing is pending or processing and every event the sender
 * knows about is in the database.
 *
 * @param database - Where the counts come from.
 * @param eventsToExpect - Events that were acknowledged.
 * @param deadline - Longest wait, in milliseconds.
 * @returns `false` when the deadline came first.
 */
export async function waitForQueueToEmpty(
  database: DemoDatabase,
  eventsToExpect: number,
  deadline: number,
): Promise<boolean> {
  const giveUpAt = Date.now() + deadline;
  let lastReport = 0;

  while (Date.now() < giveUpAt) {
    const counts = await database.countByStatus();
    const total =
      counts.pending + counts.processing + counts.processed + counts.failed;
    const isEmpty = counts.pending === 0 && counts.processing === 0;

    if (isEmpty && total >= eventsToExpect) {
      return true;
    }

    if (Date.now() - lastReport >= 5000) {
      lastReport = Date.now();
      console.log(
        `  waiting: pending ${counts.pending} | processing ${counts.processing} | processed ${counts.processed}`,
      );
    }
    await sleep(LOOK_EVERY);
  }

  return false;
}
