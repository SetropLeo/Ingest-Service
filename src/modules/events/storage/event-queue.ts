import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PipelineStage } from 'mongoose';
import { isDuplicateKeyError } from './duplicate-key-error.js';
import {
  Event,
  ONE_PROCESSING_EVENT_PER_PATIENT_INDEX,
} from './event.schema.js';

/** Where an event sits in the order of its patient, which is `ts` and then `_id`. */
export type EventPosition = Pick<Event, '_id' | 'ts'>;

/** The events seen as a queue: what a worker takes and what it finishes. */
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
   * @returns The event as it is now, or `null` when the patient is busy, has
   * nothing ready, or another worker was faster.
   * @throws When MongoDB does not confirm the update.
   */
  async takeEarliestOf(
    patientId: string,
    arrivedBefore: Date,
  ): Promise<Event | null> {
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

    return this.take(earliestEvent._id);
  }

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
   * Marks an event as processed and keeps what the external system answered.
   *
   * @param eventId - Event that finished.
   * @param outcome - Answer of the external system.
   * @param outOfOrder - Whether a newer event of the patient was processed before.
   * @throws When MongoDB does not confirm the update.
   */
  async complete(
    eventId: string,
    outcome: Record<string, unknown>,
    outOfOrder: boolean,
  ): Promise<void> {
    const storedEvent = { _id: eventId };
    const markAsProcessed = {
      $set: {
        status: 'processed',
        processedAt: new Date(),
        outcome,
        outOfOrder,
      },
    };

    await this.model.updateOne(storedEvent, markAsProcessed);
  }

  private async findBusyPatients(): Promise<string[]> {
    const processingEvents = { status: 'processing' } as const;
    const events = await this.model
      .find(processingEvents)
      .select({ patientId: 1, _id: 0 })
      // MongoDB does not choose this index alone, and without it reads everything.
      .hint(ONE_PROCESSING_EVENT_PER_PATIENT_INDEX)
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
  private async take(eventId: string): Promise<Event | null> {
    const stillPending = { _id: eventId, status: 'pending' } as const;
    const markAsProcessing = {
      $set: { status: 'processing', startedAt: new Date() },
    };

    try {
      return await this.model
        .findOneAndUpdate(stillPending, markAsProcessing, {
          returnDocument: 'after',
        })
        .lean<Event>();
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return null;
      }
      throw error;
    }
  }
}
