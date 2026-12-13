import { Logger } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExternalSystem } from '../../../infrastructure/external-system/external-system.js';
import { EventQueue } from '../storage/event-queue.js';
import { Event } from '../storage/event.schema.js';
import { EventProcessor } from './event-processor.js';

const event: Event = {
  _id: 'event-1',
  patientId: 'p-secret-1',
  type: 'heart-rate',
  data: { bpm: 72 },
  ts: new Date('2026-12-12T10:00:00Z'),
  receivedAt: new Date('2026-12-12T10:00:01Z'),
  duplicates: 0,
  status: 'processing',
  startedAt: new Date('2026-12-12T10:00:02Z'),
};

describe('EventProcessor', () => {
  const externalSystem = { process: vi.fn() };
  const queue = { complete: vi.fn(), findLatestProcessedOf: vi.fn() };
  const processor = new EventProcessor(
    externalSystem as unknown as ExternalSystem,
    queue as unknown as EventQueue,
  );
  const logError = vi
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);

  beforeEach(() => {
    vi.resetAllMocks();
    logError.mockImplementation(() => undefined);
    queue.findLatestProcessedOf.mockResolvedValue(null);
  });

  it('sends the event with its id and records the answer', async () => {
    const outcome = { result: 'ok' };
    externalSystem.process.mockResolvedValue(outcome);

    await processor.process(event);

    expect(externalSystem.process).toHaveBeenCalledWith({
      id: 'event-1',
      patientId: 'p-secret-1',
      type: 'heart-rate',
      data: { bpm: 72 },
      ts: event.ts,
    });
    expect(queue.complete).toHaveBeenCalledWith('event-1', outcome, false);
  });

  it('flags the event when a newer one of the patient was processed before', async () => {
    externalSystem.process.mockResolvedValue({ result: 'ok' });
    queue.findLatestProcessedOf.mockResolvedValue({
      _id: 'event-0',
      ts: new Date('2026-12-12T10:05:00Z'),
    });

    await processor.process(event);

    expect(queue.findLatestProcessedOf).toHaveBeenCalledWith('p-secret-1');
    expect(queue.complete).toHaveBeenCalledWith(
      'event-1',
      { result: 'ok' },
      true,
    );
  });

  it('does not complete the event when the order cannot be checked', async () => {
    externalSystem.process.mockResolvedValue({ result: 'ok' });
    queue.findLatestProcessedOf.mockRejectedValue(new Error('boom'));

    await expect(processor.process(event)).resolves.toBeUndefined();

    expect(queue.complete).not.toHaveBeenCalled();
  });

  it('does not reject and does not complete the event when the call fails', async () => {
    externalSystem.process.mockRejectedValue(new Error('boom'));

    await expect(processor.process(event)).resolves.toBeUndefined();

    expect(queue.complete).not.toHaveBeenCalled();
  });

  it('does not reject when the answer cannot be recorded', async () => {
    externalSystem.process.mockResolvedValue({ result: 'ok' });
    queue.complete.mockRejectedValue(new Error('boom'));

    await expect(processor.process(event)).resolves.toBeUndefined();
  });

  it('logs the id, the name and the code of a failure, and nothing else', async () => {
    const failure = Object.assign(new Error('failed for patient p-secret-1'), {
      name: 'ExternalError',
      code: 503,
    });
    externalSystem.process.mockRejectedValue(failure);

    await processor.process(event);

    expect(logError).toHaveBeenCalledWith(
      'Failed to process event event-1: ExternalError (code: 503)',
    );
  });
});
