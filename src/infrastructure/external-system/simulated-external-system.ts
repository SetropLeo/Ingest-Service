import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { setTimeout as sleep } from 'node:timers/promises';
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

  /**
   * Waits the configured delay, like a slow call, and then succeeds.
   *
   * @throws An `AbortError` when the signal is aborted before the delay ends.
   * The reason of the signal is its `cause`.
   */
  async process(
    _input: unknown,
    signal: AbortSignal,
  ): Promise<ExternalSystemOutcome> {
    const answer = { result: 'ok' };
    const outcome = await sleep(this.delayInMilliseconds, answer, { signal });

    return outcome;
  }
}
