import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Event } from './event.schema.js';

/** What happens to an event when an attempt to process it fails. */
@Injectable()
export class EventFailures {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

  /**
   * Keeps the event in `processing` and makes its lease expire at the next
   * attempt, so the recovery of expired leases takes it again then. The event
   * stays `processing`, so its patient stays busy and the order holds. It only
   * changes the event if the lease is still the one of the caller.
   *
   * @param eventId - Event whose attempt failed.
   * @param leaseToken - Token of the lease the caller took the event with.
   * @param errorName - Name of the error, never its message.
   * @param retryAt - When the event may be taken again.
   * @returns `true` when the retry was scheduled, `false` when the lease was lost.
   * @throws When MongoDB does not confirm the update.
   */
  async scheduleRetry(
    eventId: string,
    leaseToken: string,
    errorName: string,
    retryAt: Date,
  ): Promise<boolean> {
    const stillLeased = {
      _id: eventId,
      status: 'processing',
      leaseToken,
    } as const;
    const expireLeaseAtRetry = {
      $set: { leaseExpiresAt: retryAt, lastError: errorName },
    };

    const result = await this.model.updateOne(stillLeased, expireLeaseAtRetry);

    return result.matchedCount === 1;
  }

  /**
   * Gives the event up: it becomes `failed` and stays so until someone retries
   * it. It holds its patient, so a later event is never processed without it.
   * It only changes the event if the lease is still the one of the caller.
   *
   * @param eventId - Event that ran out of attempts.
   * @param leaseToken - Token of the lease the caller took the event with.
   * @param errorName - Name of the last error, never its message. Without it,
   * the earlier `lastError` is kept.
   * @returns `true` when the event was marked, `false` when the lease was lost.
   * @throws When MongoDB does not confirm the update.
   */
  async markFailed(
    eventId: string,
    leaseToken: string,
    errorName?: string,
  ): Promise<boolean> {
    const stillLeased = {
      _id: eventId,
      status: 'processing',
      leaseToken,
    } as const;
    const lastError = errorName === undefined ? {} : { lastError: errorName };
    const markAsFailed = {
      $set: { status: 'failed', failedAt: new Date(), ...lastError },
    };

    const result = await this.model.updateOne(stillLeased, markAsFailed);

    return result.matchedCount === 1;
  }
}
