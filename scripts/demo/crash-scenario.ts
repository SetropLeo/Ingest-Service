import { setTimeout as sleep } from 'node:timers/promises';
import { type DemoDatabase } from './database.ts';
import { DockerEnvironment, INSTANCE_SERVICES } from './docker-environment.ts';

const KILL_AT_SHARE_OF_LOAD = 0.45;
const DOWN_TIME = 10_000;

/**
 * Kills the second instance with `SIGKILL` in the middle of the load, while
 * it runs events, and starts it again a few seconds later.
 *
 * @param environment - Where the instances run.
 * @param database - Read to tell how many events were running.
 * @param loadDuration - How long the load lasts, in milliseconds.
 */
export async function crashOneInstance(
  environment: DockerEnvironment,
  database: DemoDatabase,
  loadDuration: number,
): Promise<void> {
  const victim = INSTANCE_SERVICES[1];

  await sleep(loadDuration * KILL_AT_SHARE_OF_LOAD);

  const before = await database.countByStatus();
  await environment.kill(victim);
  console.log(
    `  >> SIGKILL ${victim} with ${before.processing} events running on both instances`,
  );

  await sleep(DOWN_TIME);
  await environment.restart(victim);
  console.log(`  >> ${victim} is back after ${DOWN_TIME / 1000} s`);
}
