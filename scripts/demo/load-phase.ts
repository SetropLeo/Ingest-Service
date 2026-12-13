import { crashOneInstance } from './crash-scenario.ts';
import { type DemoDatabase } from './database.ts';
import { DockerEnvironment, INSTANCE_URLS } from './docker-environment.ts';
import { startProgress } from './progress.ts';
import { runSender, type SenderProgress, type SenderReport } from './sender.ts';
import { type TrafficPlan } from './traffic-plan.ts';

/** What the load phase measured. */
export interface LoadResult {
  report: SenderReport;
  largestBacklog: number;
}

/**
 * Sends the planned traffic to both instances while one of them is killed and
 * started again, and prints the progress.
 *
 * @param plan - The traffic.
 * @param environment - Where the instances run.
 * @param database - Read for the progress and for the crash.
 */
export async function sendLoadAndCrash(
  plan: TrafficPlan,
  environment: DockerEnvironment,
  database: DemoDatabase,
): Promise<LoadResult> {
  const progress: SenderProgress = { started: 0, acknowledged: 0 };
  const monitor = startProgress(database, progress, plan.sends.length);

  try {
    const [report] = await Promise.all([
      runSender(plan.sends, INSTANCE_URLS, progress),
      crashOneInstance(environment, database, plan.loadDurationInMilliseconds),
    ]);

    return {
      report,
      largestBacklog: monitor.stop(),
    };
  } finally {
    monitor.stop();
  }
}
