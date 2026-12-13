import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ExternalSystem, ExternalSystemOutcome } from './external-system.js';

@Injectable()
export class SimulatedExternalSystem extends ExternalSystem {
  private readonly delayInMilliseconds: number;

  constructor(config: ConfigService) {
    super();
    this.delayInMilliseconds = config.getOrThrow<number>(
      'EXTERNAL_SYSTEM_DELAY_MS',
    );
  }

  /** Waits the configured delay, like a slow call, and always succeeds. */
  async process(): Promise<ExternalSystemOutcome> {
    await new Promise((resolve) =>
      setTimeout(resolve, this.delayInMilliseconds),
    );

    return { result: 'ok' };
  }
}
