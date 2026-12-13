import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Event, TakenEvent } from './event.schema.js';
import { Lease } from './lease.js';

/** Gives back to a worker the events that a worker that died left behind. */
@Injectable()
export class EventRecovery {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

  /**
   * Takes over the event, in `processing`, whose lease has been expired the
   * longest. In one update it replaces the lease, so only one worker gets the
   * event and the previous owner can no longer record a result. The status
   * never leaves `processing`, so the patient stays busy and none of its
   * other events goes first.
   *
   * @param lease - Lease the worker gets over the event.
   * @returns The event as it is now, or `null` when no lease has expired.
   * @throws When MongoDB does not confirm the update.
   */
  async retakeExpired(lease: Lease): Promise<TakenEvent | null> {
    const now = new Date();
    const abandoned = {
      status: 'processing',
      leaseExpiresAt: { $lt: now },
    } as const;
    const replaceLease = {
      $set: {
        startedAt: now,
        leaseToken: lease.token,
        leaseExpiresAt: lease.expiresAt,
      },
      $inc: { attempts: 1 },
    };
    const longestExpiredFirst = { leaseExpiresAt: 1 } as const;

    return this.model
      .findOneAndUpdate(abandoned, replaceLease, {
        sort: longestExpiredFirst,
        returnDocument: 'after',
      })
      .lean<TakenEvent>();
  }
}
