import { type DemoDatabase } from './database.ts';
import { type SenderProgress } from './sender.ts';

const SAMPLE_EVERY = 1000;
const PRINT_EVERY = 5;

/** Prints a line every few seconds and remembers the largest backlog. */
export interface ProgressMonitor {
  /** Stops printing. Returns the most events that waited or ran at once. */
  stop(): number;
}

/**
 * Samples the database once a second and prints one line every five seconds.
 *
 * @param database - Where the counts come from.
 * @param progress - What the sender has done.
 * @param totalSends - Requests the sender will make.
 */
export function startProgress(
  database: DemoDatabase,
  progress: SenderProgress,
  totalSends: number,
): ProgressMonitor {
  const startedAt = Date.now();
  let largestBacklog = 0;
  let samples = 0;
  let isReading = false;

  const sample = async () => {
    if (isReading) {
      return;
    }
    isReading = true;

    try {
      const counts = await database.countByStatus();
      const backlog = counts.pending + counts.processing;
      largestBacklog = Math.max(largestBacklog, backlog);
      samples += 1;

      if (samples % PRINT_EVERY === 1) {
        console.log(
          `  [${formatElapsed(Date.now() - startedAt)}] sent ${progress.started}/${totalSends} ` +
            `(acknowledged ${progress.acknowledged}) | pending ${counts.pending} | ` +
            `processing ${counts.processing} | processed ${counts.processed}`,
        );
      }
    } catch {
      // A missed sample is not worth stopping the demo.
    } finally {
      isReading = false;
    }
  };

  const timer = setInterval(() => void sample(), SAMPLE_EVERY);

  return {
    stop: () => {
      clearInterval(timer);
      return largestBacklog;
    },
  };
}

function formatElapsed(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');

  return `${minutes}:${seconds}`;
}
