import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventResults } from '../repositories/event-results.js';
import { OperationsService } from './operations.service.js';

describe('OperationsService', () => {
  const results = { requeueFailed: vi.fn() };
  const operations = new OperationsService(results as unknown as EventResults);

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('answers with the id of the event it put back', async () => {
    results.requeueFailed.mockResolvedValue('requeued');

    await expect(operations.retryFailedEvent('event-1')).resolves.toEqual({
      id: 'event-1',
    });
    expect(results.requeueFailed).toHaveBeenCalledWith('event-1');
  });

  it('refuses an unknown event', async () => {
    results.requeueFailed.mockResolvedValue('not-found');

    await expect(operations.retryFailedEvent('event-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('refuses an event that has not failed', async () => {
    results.requeueFailed.mockResolvedValue('not-failed');

    await expect(operations.retryFailedEvent('event-1')).rejects.toThrow(
      ConflictException,
    );
  });
});
