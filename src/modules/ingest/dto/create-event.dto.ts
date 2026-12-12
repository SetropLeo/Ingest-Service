import {
  IsISO8601,
  IsNotEmpty,
  IsObject,
  IsRFC3339,
  IsString,
} from 'class-validator';

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  patientId: string;

  @IsString()
  @IsNotEmpty()
  type: string;

  @IsObject()
  data: Record<string, unknown>;

  // IsRFC3339 requires time and offset, which IsISO8601 does not; IsISO8601 in
  // strict mode rejects dates that do not exist (30 February), which IsRFC3339 accepts.
  @IsRFC3339()
  @IsISO8601({ strict: true })
  ts: string;
}
