import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { setTimeout as sleep } from 'node:timers/promises';
import { ExternalSystem, ExternalSystemOutcome } from './external-system.js';

/** The failure the simulated system raises when it is set to fail. */
export class SimulatedExternalSystemError extends Error {
  override name = 'SimulatedExternalSystemError';
}

@Injectable()
export class SimulatedExternalSystem extends ExternalSystem {
  private readonly delayInMilliseconds: number;
  private readonly failureRate: number;

  constructor(config: ConfigService) {
    super();
    this.delayInMilliseconds = config.getOrThrow<number>(
      'EXTERNAL_SYSTEM_DELAY_MS',
    );
    this.failureRate = config.getOrThrow<number>(
      'EXTERNAL_SYSTEM_FAILURE_RATE',
    );
  }

  /**
   * Waits the configured delay, like a slow call, and then succeeds or, in
   * `EXTERNAL_SYSTEM_FAILURE_RATE` of the calls, fails.
   *
   * @throws A `SimulatedExternalSystemError` when the call is set to fail.
   * @throws An `AbortError` when the signal is aborted before the delay ends.
   * The reason of the signal is its `cause`.
   */
  async process(
    _input: unknown,
    signal: AbortSignal,
  ): Promise<ExternalSystemOutcome> {
    const outcome = await sleep(
      this.delayInMilliseconds,
      { result: 'ok' },
      { signal },
    );
    const shouldFail = Math.random() < this.failureRate;

    if (shouldFail) {
      throw new SimulatedExternalSystemError('Simulated failure');
    }

    return outcome;
  }
}
