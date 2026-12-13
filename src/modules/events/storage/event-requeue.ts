import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Event } from './event.schema.js';

/** What happened to an event when someone asked to try it again. */
export type RequeueResult = 'requeued' | 'not-failed' | 'not-found';

/** Puts failed events back in the queue. */
@Injectable()
export class EventRequeue {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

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
}
