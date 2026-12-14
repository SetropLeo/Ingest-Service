import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventResults } from './repositories/event-results.js';
import { EventsRepository } from './repositories/events.repository.js';
import { EventsService } from './events.service.js';

describe('EventsService', () => {
  const results = { requeueFailed: vi.fn() };
  const events = new EventsService(
    {} as EventsRepository,
    results as unknown as EventResults,
  );

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('answers with the id of the event it put back', async () => {
    results.requeueFailed.mockResolvedValue('requeued');

    await expect(events.retryFailedEvent('event-1')).resolves.toEqual({
      id: 'event-1',
    });
    expect(results.requeueFailed).toHaveBeenCalledWith('event-1');
  });

  it('refuses an unknown event', async () => {
    results.requeueFailed.mockResolvedValue('not-found');

    await expect(events.retryFailedEvent('event-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('refuses an event that has not failed', async () => {
    results.requeueFailed.mockResolvedValue('not-failed');

    await expect(events.retryFailedEvent('event-1')).rejects.toThrow(
      ConflictException,
    );
  });
});
