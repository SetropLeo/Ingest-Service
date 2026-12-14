import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PipelineStage } from 'mongoose';
import { isDuplicateKeyError } from './duplicate-key-error.js';
import { Lease } from './lease.js';
import {
  Event,
  BUSY_STATUSES,
  ONE_BUSY_EVENT_PER_PATIENT_INDEX,
  TakenEvent,
} from '../schemas/event.schema.js';

/**
 * The events seen as a queue: how a worker takes over the events of a worker
 * that died, finds the patients that are ready and takes their events.
 */
@Injectable()
export class EventQueue {
  constructor(@InjectModel(Event.name) private readonly model: Model<Event>) {}

  /**
   * Finds patients that can start now: no event in `processing` and at least one
   * pending event that arrived before `arrivedBefore`. It is only a hint, because
   * the answer is old by the time it is used, so `takeEarliestOf` checks again.
   *
   * @param arrivedBefore - Latest arrival that already waited long enough.
   * @param limit - Most patients to return.
   * @returns Patient ids, the one waiting longest first.
   * @throws When MongoDB does not answer.
   */
  async findReadyPatients(
    arrivedBefore: Date,
    limit: number,
  ): Promise<string[]> {
    const busyPatients = await this.findBusyPatients();
    const pipeline = this.readyPatientsPipeline(
      busyPatients,
      arrivedBefore,
      limit,
    );
    const patients = await this.model.aggregate<{ _id: string }>(pipeline);

    return patients.map((patient) => patient._id);
  }

  /**
   * Takes the earliest pending event of a patient and marks it as processing.
   * It is the earliest even if a later one is the only that waited long enough,
   * so a later event never goes first.
   *
   * @param patientId - Patient to take from.
   * @param arrivedBefore - Latest arrival that already waited long enough. The
   * patient needs at least one pending event that arrived before it.
   * @param lease - Lease the worker gets over the event.
   * @returns The event as it is now, or `null` when the patient is busy, has
   * nothing ready, or another worker was faster.
   * @throws When MongoDB does not confirm the update.
   */
  async takeEarliestOf(
    patientId: string,
    arrivedBefore: Date,
    lease: Lease,
  ): Promise<TakenEvent | null> {
    const earliestEvent = await this.findEarliestPendingOf(patientId);

    if (earliestEvent === null) {
      return null;
    }

    const hasWaitedLongEnough = await this.hasPendingArrivedBefore(
      patientId,
      arrivedBefore,
    );

    if (!hasWaitedLongEnough) {
      return null;
    }

    return this.take(earliestEvent._id, lease);
  }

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

  private async findBusyPatients(): Promise<string[]> {
    const busyEvents = { status: { $in: [...BUSY_STATUSES] } };
    const events = await this.model
      .find(busyEvents)
      .select({ patientId: 1, _id: 0 })
      // MongoDB does not choose this index alone, and without it reads everything.
      .hint(ONE_BUSY_EVENT_PER_PATIENT_INDEX)
      .lean<Array<{ patientId: string }>>();

    return events.map((event) => event.patientId);
  }

  private readyPatientsPipeline(
    busyPatients: string[],
    arrivedBefore: Date,
    limit: number,
  ): PipelineStage[] {
    return [
      {
        $match: {
          status: 'pending',
          // The bound on the patient is what lets MongoDB jump from one patient
          // to the next. Without it, it reads every pending event.
          patientId: { $nin: busyPatients, $gt: '' },
        },
      },
      { $sort: { patientId: 1, receivedAt: 1 } },
      {
        $group: { _id: '$patientId', waitingSince: { $first: '$receivedAt' } },
      },
      { $match: { waitingSince: { $lte: arrivedBefore } } },
      { $sort: { waitingSince: 1 } },
      { $limit: limit },
    ];
  }

  private async findEarliestPendingOf(
    patientId: string,
  ): Promise<{ _id: string } | null> {
    const pendingOfPatient = { patientId, status: 'pending' } as const;
    const earliestFirst = { ts: 1, _id: 1 } as const;

    return this.model
      .findOne(pendingOfPatient)
      .sort(earliestFirst)
      .select({ _id: 1 })
      .lean<{ _id: string }>();
  }

  private async hasPendingArrivedBefore(
    patientId: string,
    arrivedBefore: Date,
  ): Promise<boolean> {
    const waitedLongEnough = {
      patientId,
      status: 'pending',
      receivedAt: { $lte: arrivedBefore },
    } as const;
    const readyEvent = await this.model.exists(waitedLongEnough);

    return readyEvent !== null;
  }

  /**
   * Marks the event as processing only if it is still pending. A duplicate key
   * error means the patient became busy in the meantime, which is not a failure.
   */
  private async take(
    eventId: string,
    lease: Lease,
  ): Promise<TakenEvent | null> {
    const stillPending = { _id: eventId, status: 'pending' } as const;
    const markAsProcessing = {
      $set: {
        status: 'processing',
        startedAt: new Date(),
        leaseToken: lease.token,
        leaseExpiresAt: lease.expiresAt,
      },
      $inc: { attempts: 1 },
    };

    try {
      return await this.model
        .findOneAndUpdate(stillPending, markAsProcessing, {
          returnDocument: 'after',
        })
        .lean<TakenEvent>();
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return null;
      }
      throw error;
    }
  }
}
