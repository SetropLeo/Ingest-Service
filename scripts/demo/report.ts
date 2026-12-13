import { type Check } from './verification.ts';

/** Numbers that are shown but not checked. */
export interface RunStatistics {
  uniqueEvents: number;
  requestsSent: number;
  failedAttempts: number;
  loadSeconds: number;
  totalSeconds: number;
  responseTimes: number[];
  largestBacklog: number;
}

/**
 * Prints the checks as a table, then the numbers of the run.
 *
 * @param checks - Result of the verification.
 * @param statistics - What the run measured.
 */
export function printReport(checks: Check[], statistics: RunStatistics): void {
  const nameWidth = Math.max(...checks.map((check) => check.name.length));
  const expectedWidth = Math.max(
    ...checks.map((check) => check.expected.length),
  );
  const observedWidth = Math.max(
    ...checks.map((check) => check.observed.length),
  );

  console.log('\nChecks');
  console.log(
    `  ${'Check'.padEnd(nameWidth)}  ${'Expected'.padEnd(expectedWidth)}  ${'Observed'.padEnd(observedWidth)}  Result`,
  );

  for (const check of checks) {
    const result = check.passed ? 'PASS' : 'FAIL';
    console.log(
      `  ${check.name.padEnd(nameWidth)}  ${check.expected.padEnd(expectedWidth)}  ${check.observed.padEnd(observedWidth)}  ${result}`,
    );
  }

  printStatistics(statistics);

  const failed = checks.filter((check) => !check.passed);
  console.log(
    failed.length === 0
      ? '\nAll checks passed.'
      : `\n${failed.length} check(s) FAILED.`,
  );
}

function printStatistics(statistics: RunStatistics): void {
  const acceptedPerMinute =
    (statistics.uniqueEvents / statistics.loadSeconds) * 60;
  const p95 = percentile(statistics.responseTimes, 0.95);
  const slowest = Math.max(0, ...statistics.responseTimes);

  console.log('\nNumbers');
  console.log(
    `  Unique events accepted     ${statistics.uniqueEvents} in ${statistics.loadSeconds.toFixed(0)} s (${acceptedPerMinute.toFixed(0)} per minute)`,
  );
  console.log(
    `  Requests sent              ${statistics.requestsSent} (${statistics.failedAttempts} without a 202, resent)`,
  );
  console.log(
    `  Response time p95 / max    ${p95.toFixed(0)} ms / ${slowest.toFixed(0)} ms`,
  );
  console.log(
    `  Largest backlog            ${statistics.largestBacklog} events waiting or running`,
  );
  console.log(
    `  Everything processed after ${statistics.totalSeconds.toFixed(0)} s`,
  );
}

/** The value below which the given share of the values fall. */
export function percentile(values: number[], share: number): number {
  if (values.length === 0) {
    return 0;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const position = Math.ceil(share * sorted.length) - 1;

  return sorted[Math.max(0, position)];
}
