import { randomUUID } from 'node:crypto';

/** The right of one worker to process an event until a given moment. */
export interface Lease {
  /** Unique to this lease, so a worker that lost it can be told apart. */
  token: string;
  expiresAt: Date;
}

/**
 * Creates a lease that starts now.
 *
 * @param durationInMilliseconds - How long the lease lasts.
 */
export function createLease(durationInMilliseconds: number): Lease {
  const now = Date.now();

  return {
    token: randomUUID(),
    expiresAt: new Date(now + durationInMilliseconds),
  };
}
