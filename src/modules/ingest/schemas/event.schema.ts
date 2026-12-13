import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

// minimize: false stores `data: {}` as sent instead of dropping it. See ADR 0007.
@Schema({ collection: 'events', minimize: false, versionKey: false })
export class Event {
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
}

export const EventSchema = SchemaFactory.createForClass(Event);
