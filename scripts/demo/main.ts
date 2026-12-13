import { connectDatabase, type DemoDatabase } from './database.ts';
import { DockerEnvironment, MONGODB_URL } from './docker-environment.ts';
import { sendLoadAndCrash } from './load-phase.ts';
import { readOptions } from './options.ts';
import { waitForQueueToEmpty } from './queue-drain.ts';
import { printReport } from './report.ts';
import { toSenderFacts } from './sender-facts.ts';
import { buildTrafficPlan } from './traffic-plan.ts';
import { verify } from './verification.ts';

const DRAIN_DEADLINE = 180_000;

/**
 * The demonstration, phase by phase. It leaves nothing behind, even when a
 * check fails, something throws, or the person presses Ctrl+C, unless
 * `--keep` is given.
 */
async function main(): Promise<number> {
  const options = readOptions(process.argv.slice(2), process.env);
  const environment = new DockerEnvironment();
  const plan = buildTrafficPlan(options);
  let database: DemoDatabase | undefined;

  process.once('SIGINT', () => leave(environment, 'Interrupted'));
  process.once('SIGTERM', () => leave(environment, 'Terminated'));

  try {
    announce(
      '1/4 Starting MongoDB and two API instances (the first run builds the image)',
    );
    await environment.assertReady();
    await environment.start();
    database = await connectDatabase(MONGODB_URL);

    announce(
      `2/4 Sending ${plan.uniqueEvents} events from ${options.patients} patients over ${options.minutes} min: ` +
        `${plan.sends.length - plan.uniqueEvents} repeats, shuffled, ${plan.lateEventKeys.length} very late, ` +
        'and one instance killed with SIGKILL in the middle',
    );
    const loadStartedAt = Date.now();
    const load = await sendLoadAndCrash(plan, environment, database);

    announce('3/4 Waiting for the queue to empty');
    const acknowledged = load.report.acknowledgementsById.size;
    const isEmpty = await waitForQueueToEmpty(
      database,
      acknowledged,
      DRAIN_DEADLINE,
    );
    const totalSeconds = (Date.now() - loadStartedAt) / 1000;

    announce('4/4 Checking the database against what the sender knows');
    const stored = await database.readEvents();
    const facts = toSenderFacts(plan, load.report);
    const checks = verify(facts, stored);
    const requestsSent = plan.sends.length;

    printReport(checks, {
      uniqueEvents: plan.uniqueEvents,
      requestsSent,
      failedAttempts: load.report.failedAttempts,
      loadSeconds: options.minutes * 60,
      totalSeconds,
      responseTimes: load.report.responseTimes,
      largestBacklog: load.largestBacklog,
    });

    if (!isEmpty) {
      console.error(
        `\nThe queue was not empty after ${DRAIN_DEADLINE / 1000} s.`,
      );
    }
    return isEmpty && checks.every((check) => check.passed) ? 0 : 1;
  } catch (error) {
    console.error(`\nThe demonstration failed: ${(error as Error).message}`);
    return 1;
  } finally {
    await database?.close();
    await finish(environment, options.keep);
  }
}

function announce(phase: string): void {
  console.log(`\n${phase}`);
}

async function finish(
  environment: DockerEnvironment,
  keep: boolean,
): Promise<void> {
  if (keep) {
    console.log(
      '\nLeft running (--keep). APIs on http://127.0.0.1:3101 and :3102, MongoDB on mongodb://127.0.0.1:27117/ingest.' +
        '\nRemove it with: docker compose -f docker-compose.demo.yml down --volumes && docker rmi ingest-demo-api',
    );
    return;
  }

  console.log('\nRemoving the demo environment');
  await environment.stop();
}

function leave(environment: DockerEnvironment, reason: string): never {
  console.log(`\n${reason}: removing the demo environment`);
  environment.stopNow();
  process.exit(130);
}

process.exitCode = await main();
