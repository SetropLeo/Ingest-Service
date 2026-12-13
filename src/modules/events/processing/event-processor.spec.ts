import { Logger } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExternalSystem } from '../../../infrastructure/external-system/external-system.js';
import { EventsRepository } from '../storage/events.repository.js';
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
  const repository = { complete: vi.fn() };
  const processor = new EventProcessor(
    externalSystem as unknown as ExternalSystem,
    repository as unknown as EventsRepository,
  );
  const logError = vi
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);

  beforeEach(() => {
    vi.resetAllMocks();
    logError.mockImplementation(() => undefined);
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
    expect(repository.complete).toHaveBeenCalledWith('event-1', outcome);
  });

  it('does not reject and does not complete the event when the call fails', async () => {
    externalSystem.process.mockRejectedValue(new Error('boom'));

    await expect(processor.process(event)).resolves.toBeUndefined();

    expect(repository.complete).not.toHaveBeenCalled();
  });

  it('does not reject when the answer cannot be recorded', async () => {
    externalSystem.process.mockResolvedValue({ result: 'ok' });
    repository.complete.mockRejectedValue(new Error('boom'));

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
