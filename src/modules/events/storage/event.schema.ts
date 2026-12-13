import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

const EVENT_STATUSES = [
  'pending',
  'processing',
  'processed',
  'failed',
] as const;
type EventStatus = (typeof EVENT_STATUSES)[number];

// Without `minimize: false`, Mongoose would drop an empty `data`.
@Schema({ collection: 'events', minimize: false, versionKey: false })
export class Event {
  /** Hash of the content, so MongoDB refuses a repeated event. */
  @Prop({ type: String })
  _id: string;

  @Prop({ required: true })
  patientId: string;

  @Prop({ required: true })
  type: string;

  @Prop({ type: Object, required: true })
  data: Record<string, unknown>;

  @Prop({ required: true })
  ts: Date;

  @Prop({ required: true })
  receivedAt: Date;

  /** Times the same event arrived again after the first. */
  @Prop({ default: 0 })
  duplicates: number;

  /** Where the event is in its processing. The collection is also the queue. */
  @Prop({ type: String, enum: EVENT_STATUSES, default: 'pending' })
  status: EventStatus;

  /** When a worker took the event, the last time it was taken. */
  @Prop()
  startedAt?: Date;

  /** Times a worker took the event. More than one means an earlier worker did not finish. */
  @Prop({ default: 0 })
  attempts: number;

  /** Until when the worker that took the event owns it. After that, another may take it. */
  @Prop()
  leaseExpiresAt?: Date;

  /** Identifies the lease. Only the worker that holds it can record the result. */
  @Prop()
  leaseToken?: string;

  /** Name of the error of the last failed attempt. Never its message, which can carry clinical data. */
  @Prop()
  lastError?: string;

  /** When the event was given up after its last attempt. */
  @Prop()
  failedAt?: Date;

  /** When the processing finished. */
  @Prop()
  processedAt?: Date;

  /** What the external system answered. */
  @Prop({ type: Object })
  outcome?: Record<string, unknown>;

  /**
   * Whether a newer event of the same patient was processed before this one.
   * It is saved with the outcome, so a processed event always has it.
   */
  @Prop()
  outOfOrder?: boolean;
}

/** An event a worker took: it always has a lease. */
export type TakenEvent = Event &
  Required<Pick<Event, 'leaseToken' | 'leaseExpiresAt'>>;

/** Event to be stored. The schema fills in the fields of the processing. */
export type NewEvent = Pick<
  Event,
  '_id' | 'patientId' | 'type' | 'data' | 'ts' | 'receivedAt'
>;

export const EventSchema = SchemaFactory.createForClass(Event);

/**
 * Statuses in which an event holds its patient: an event that is being
 * processed, and one that failed for good until someone retries it.
 */
export const BUSY_STATUSES = ['processing', 'failed'] as const;

/**
 * Lets only one event of a patient be `processing` or `failed`: MongoDB refuses
 * a second one with a duplicate key error, even from another instance. A failed
 * event therefore blocks the later events of its patient. The name differs from
 * the earlier index, which only covered `processing`, because an index with the
 * same name and other options stops the application on an existing database.
 */
export const ONE_BUSY_EVENT_PER_PATIENT_INDEX = 'one_busy_event_per_patient';
EventSchema.index(
  { patientId: 1 },
  {
    name: ONE_BUSY_EVENT_PER_PATIENT_INDEX,
    unique: true,
    partialFilterExpression: { status: { $in: [...BUSY_STATUSES] } },
  },
);

// Finds the earliest pending event of a patient, and the latest processed one.
EventSchema.index(
  { patientId: 1, status: 1, ts: 1, _id: 1 },
  { name: 'patient_status_ts_id' },
);

/**
 * Lists the patients that have pending events, with the oldest arrival of each,
 * by skipping from one patient to the next instead of reading every event.
 */
EventSchema.index(
  { patientId: 1, receivedAt: 1 },
  {
    name: 'pending_by_patient_and_arrival',
    partialFilterExpression: { status: 'pending' },
  },
);

/** Finds the events whose lease expired, which a crashed worker left behind. */
export const PROCESSING_BY_LEASE_EXPIRY_INDEX = 'processing_by_lease_expiry';
EventSchema.index(
  { leaseExpiresAt: 1 },
  {
    name: PROCESSING_BY_LEASE_EXPIRY_INDEX,
    partialFilterExpression: { status: 'processing' },
  },
);

/** Counts the pending events and finds the oldest one, whatever its patient. */
export const PENDING_BY_ARRIVAL_INDEX = 'pending_by_arrival';
EventSchema.index(
  { receivedAt: 1 },
  {
    name: PENDING_BY_ARRIVAL_INDEX,
    partialFilterExpression: { status: 'pending' },
  },
);
