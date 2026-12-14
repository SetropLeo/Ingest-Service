import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Event } from './event.schema.js';

/** Where an event sits in the order of its patient, which is `ts` and then `_id`. */
export type EventPosition = Pick<Event, '_id' | 'ts'>;

/** What happened to an event when someone asked to try it again. */
export type RequeueResult = 'requeued' | 'not-failed' | 'not-found';

/**
 * What happens to an event after an attempt: its result is recorded, it is tried
 * again, it is given up, or someone puts it back in the queue.
 */
@Injectable()
export class EventResults {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

  /**
   * Finds the processed event that comes last in the order of its patient.
   *
   * @param patientId - Patient to look at.
   * @returns Its position, or `null` when the patient has none processed.
   * @throws When MongoDB does not answer.
   */
  async findLatestProcessedOf(
    patientId: string,
  ): Promise<EventPosition | null> {
    const processedOfPatient = { patientId, status: 'processed' } as const;
    const latestFirst = { ts: -1, _id: -1 } as const;

    return this.model
      .findOne(processedOfPatient)
      .sort(latestFirst)
      .select({ ts: 1 })
      .lean<EventPosition>();
  }

  /**
   * Marks an event as processed and keeps what the external system answered,
   * only if the lease is still the one of the caller. A worker whose lease
   * expired and was taken by another cannot overwrite the result of the other.
   *
   * @param eventId - Event that finished.
   * @param leaseToken - Token of the lease the caller took the event with.
   * @param outcome - Answer of the external system.
   * @param outOfOrder - Whether a newer event of the patient was processed before.
   * @returns `true` when the result was recorded, `false` when the lease was lost.
   * @throws When MongoDB does not confirm the update.
   */
  async complete(
    eventId: string,
    leaseToken: string,
    outcome: Record<string, unknown>,
    outOfOrder: boolean,
  ): Promise<boolean> {
    const stillLeased = this.stillLeased(eventId, leaseToken);
    const markAsProcessed = {
      $set: {
        status: 'processed',
        processedAt: new Date(),
        outcome,
        outOfOrder,
      },
    };

    const result = await this.model.updateOne(stillLeased, markAsProcessed);

    return result.matchedCount === 1;
  }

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
    const stillLeased = this.stillLeased(eventId, leaseToken);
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
    const stillLeased = this.stillLeased(eventId, leaseToken);
    const lastError = errorName === undefined ? {} : { lastError: errorName };
    const markAsFailed = {
      $set: { status: 'failed', failedAt: new Date(), ...lastError },
    };

    const result = await this.model.updateOne(stillLeased, markAsFailed);

    return result.matchedCount === 1;
  }

  /**
   * Turns a `failed` event into `pending` again, with no attempts and no
   * error. It is one atomic update that finds the event still `failed`, so two
   * calls never requeue it twice. The patient is free again, and its earliest
   * pending event goes first.
   *
   * @param eventId - Event to try again.
   * @returns `requeued`, `not-failed` when the event is in another state, or
   * `not-found` when there is no such event.
   * @throws When MongoDB does not confirm the update.
   */
  async requeueFailed(eventId: string): Promise<RequeueResult> {
    const stillFailed = { _id: eventId, status: 'failed' } as const;
    const backToPending = {
      $set: { status: 'pending', attempts: 0 },
      $unset: {
        lastError: '',
        failedAt: '',
        startedAt: '',
        leaseToken: '',
        leaseExpiresAt: '',
      },
    };

    const requeued = await this.model
      .findOneAndUpdate(stillFailed, backToPending)
      .select({ _id: 1 })
      .lean();

    if (requeued) {
      return 'requeued';
    }

    const exists = await this.model.exists({ _id: eventId });

    return exists ? 'not-failed' : 'not-found';
  }

  /**
   * Finds the event only while the caller holds its lease, so a worker that
   * lost it cannot write over the one that took the event.
   */
  private stillLeased(eventId: string, leaseToken: string) {
    return { _id: eventId, status: 'processing', leaseToken } as const;
  }
}
