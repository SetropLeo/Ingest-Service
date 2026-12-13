import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  Min,
  validateSync,
} from 'class-validator';

const MAX_PORT = 65535;

export class EnvironmentVariables {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PORT)
  PORT: number = 3000;

  @IsString()
  @IsNotEmpty()
  MONGODB_URI: string;

  /** Events processed at the same time, per instance. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  WORKER_CONCURRENCY: number = 200;

  /** Wait before looking again when there is no event to process. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  WORKER_POLL_INTERVAL_MS: number = 500;

  /** Duration of the simulated call to the external system. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  EXTERNAL_SYSTEM_DELAY_MS: number = 5000;

  /** Time an event waits after arriving, so one that arrives late can still be put in order. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  ORDERING_WINDOW_MS: number = 2000;
}

/**
 * Checks the environment at startup, so a wrong value stops the application at once.
 *
 * @param config - Raw variables, from the environment and the `.env` file.
 * @returns The variables converted to their types, with the defaults applied.
 * @throws When a variable is missing or invalid. The message names the variable
 * and never prints its value, because the connection string may hold credentials.
 */
export function validateEnvironment(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const environment = plainToInstance(EnvironmentVariables, config);
  const errors = validateSync(environment);

  if (errors.length > 0) {
    const problems = errors.map((error) => {
      const failedRules = Object.keys(error.constraints ?? {}).join(', ');
      return `${error.property} (${failedRules})`;
    });

    throw new Error(`Invalid environment variables: ${problems.join('; ')}`);
  }

  return environment;
}
