import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExternalSystem } from './external-system.js';
import { SimulatedExternalSystem } from './simulated-external-system.js';

const input = {
  id: 'event-1',
  patientId: 'p1',
  type: 'heart-rate',
  data: {},
  ts: new Date('2026-12-12T10:00:00Z'),
};

describe('SimulatedExternalSystem', () => {
  const config = { getOrThrow: vi.fn().mockReturnValue(5000) };
  const externalSystem: ExternalSystem = new SimulatedExternalSystem(
    config as unknown as ConfigService,
  );

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('answers only after the configured delay', async () => {
    const onAnswer = vi.fn();
    const call = externalSystem.process(input).then(onAnswer);

    await vi.advanceTimersByTimeAsync(4999);
    expect(onAnswer).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await call;
    expect(onAnswer).toHaveBeenCalledWith({ result: 'ok' });
  });
});
