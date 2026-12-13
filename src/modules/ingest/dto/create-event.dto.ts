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

  // Both validators are needed; removing either lets invalid timestamps through. See ADR 0007.
  @IsRFC3339()
  @IsISO8601({ strict: true })
  ts: string;
}
