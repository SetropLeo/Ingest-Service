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

  // IsRFC3339 requires a time zone; IsISO8601 refuses dates that do not exist.
  @IsRFC3339()
  @IsISO8601({ strict: true })
  ts: string;
}
