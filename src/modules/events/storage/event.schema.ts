import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

const EVENT_STATUSES = ['pending', 'processing', 'processed'] as const;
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

  /** When a worker took the event. */
  @Prop()
  startedAt?: Date;

  /** When the processing finished. */
  @Prop()
  processedAt?: Date;

  /** What the external system answered. */
  @Prop({ type: Object })
  outcome?: Record<string, unknown>;
}

/** Event to be stored. The schema fills in the fields of the processing. */
export type NewEvent = Pick<
  Event,
  '_id' | 'patientId' | 'type' | 'data' | 'ts' | 'receivedAt'
>;

export const EventSchema = SchemaFactory.createForClass(Event);

// Lets a worker find the oldest pending event without reading the collection.
EventSchema.index({ status: 1, ts: 1 }, { name: 'status_and_ts' });

/**
 * Lets only one event of a patient be `processing`: MongoDB refuses a second one
 * with a duplicate key error, even from another instance.
 */
export const ONE_PROCESSING_EVENT_PER_PATIENT_INDEX =
  'one_processing_event_per_patient';
EventSchema.index(
  { patientId: 1 },
  {
    name: ONE_PROCESSING_EVENT_PER_PATIENT_INDEX,
    unique: true,
    partialFilterExpression: { status: 'processing' },
  },
);
