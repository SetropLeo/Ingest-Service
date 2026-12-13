import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExternalSystem } from './external-system.js';
import { SimulatedExternalSystem } from './simulated-external-system.js';

const input = {
  id: 'event-1',
  patientId: 'p1',
  type: 'heart-rate',
  data: {},
  ts: new Date('2026-12-12T10:00:00Z'),
};

// Real timers: the timers of `node:timers/promises` are not covered by fake timers.
const DELAY = 100;

describe('SimulatedExternalSystem', () => {
  const createSystem = (failureRate: number): ExternalSystem => {
    const settings = {
      EXTERNAL_SYSTEM_DELAY_MS: DELAY,
      EXTERNAL_SYSTEM_FAILURE_RATE: failureRate,
    };
    const config = {
      getOrThrow: (name: keyof typeof settings) => settings[name],
    };

    return new SimulatedExternalSystem(config as unknown as ConfigService);
  };
  const externalSystem = createSystem(0);

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('answers only after the configured delay', async () => {
    const startedAt = Date.now();

    const outcome = await externalSystem.process(
      input,
      new AbortController().signal,
    );

    const elapsed = Date.now() - startedAt;
    expect(outcome).toEqual({ result: 'ok' });
    expect(elapsed).toBeGreaterThanOrEqual(DELAY - 10);
  });

  it('fails after the delay, with an error of its own name, when the draw is below the failure rate', async () => {
    const system = createSystem(0.3);
    vi.spyOn(Math, 'random').mockReturnValue(0.29);
    const startedAt = Date.now();

    const call = system.process(input, new AbortController().signal);

    await expect(call).rejects.toMatchObject({
      name: 'SimulatedExternalSystemError',
    });
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(DELAY - 10);
  });

  it('succeeds when the draw is at or above the failure rate', async () => {
    const system = createSystem(0.3);
    vi.spyOn(Math, 'random').mockReturnValue(0.3);

    const call = system.process(input, new AbortController().signal);

    await expect(call).resolves.toEqual({ result: 'ok' });
  });

  it('never fails with the default rate of 0', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const call = externalSystem.process(input, new AbortController().signal);

    await expect(call).resolves.toEqual({ result: 'ok' });
  });

  it('rejects with an AbortError, caused by the reason of the signal, when cancelled during the delay', async () => {
    const controller = new AbortController();
    const call = externalSystem.process(input, controller.signal);
    const failure = expect(call).rejects.toMatchObject({
      name: 'AbortError',
      cause: 'too slow',
    });

    controller.abort('too slow');

    await failure;
  });

  it('rejects at once when the signal is already aborted', async () => {
    const startedAt = Date.now();
    const call = externalSystem.process(input, AbortSignal.abort('too slow'));

    await expect(call).rejects.toMatchObject({
      name: 'AbortError',
      cause: 'too slow',
    });
    expect(Date.now() - startedAt).toBeLessThan(DELAY);
  });
});
