import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

// minimize: false stores `data: {}` as sent instead of dropping it. See ADR 0007.
@Schema({ collection: 'events', minimize: false, versionKey: false })
export class Event {
  // Content hash, so the unique _id index rejects a repeated event. See ADR 0010.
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

  // Times the same event arrived again after the first.
  @Prop({ default: 0 })
  duplicates: number;
}

// `duplicates` is left out: the schema starts it at 0.
export type NewEvent = Omit<Event, 'duplicates'>;

export const EventSchema = SchemaFactory.createForClass(Event);
