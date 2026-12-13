const LONGEST_DELAY_MS = 5 * 60 * 1000;

/**
 * How long a failed event waits before its next attempt: the first delay,
 * doubled at each attempt, up to 5 minutes. There is no random jitter, because
 * the worker slots already limit how many retries run together.
 *
 * @param attempts - Attempts made so far, at least 1.
 * @param firstDelayInMilliseconds - Wait after the first attempt.
 */
export function retryDelayInMilliseconds(
  attempts: number,
  firstDelayInMilliseconds: number,
): number {
  const doublings = attempts - 1;
  const delay = firstDelayInMilliseconds * 2 ** doublings;

  return Math.min(delay, LONGEST_DELAY_MS);
}
