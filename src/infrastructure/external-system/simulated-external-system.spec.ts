import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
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
  const config = { getOrThrow: vi.fn().mockReturnValue(DELAY) };
  const externalSystem: ExternalSystem = new SimulatedExternalSystem(
    config as unknown as ConfigService,
  );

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
