import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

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
}

/** Event to be stored. The schema starts `duplicates` at 0. */
export type NewEvent = Omit<Event, 'duplicates'>;

export const EventSchema = SchemaFactory.createForClass(Event);
