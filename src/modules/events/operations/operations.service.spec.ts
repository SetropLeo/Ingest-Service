import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventRequeue } from '../storage/event-requeue.js';
import { OperationsService } from './operations.service.js';

describe('OperationsService', () => {
  const requeue = { requeueFailed: vi.fn() };
  const operations = new OperationsService(requeue as unknown as EventRequeue);

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('answers with the id of the event it put back', async () => {
    requeue.requeueFailed.mockResolvedValue('requeued');

    await expect(operations.retryFailedEvent('event-1')).resolves.toEqual({
      id: 'event-1',
    });
    expect(requeue.requeueFailed).toHaveBeenCalledWith('event-1');
  });

  it('refuses an unknown event', async () => {
    requeue.requeueFailed.mockResolvedValue('not-found');

    await expect(operations.retryFailedEvent('event-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('refuses an event that has not failed', async () => {
    requeue.requeueFailed.mockResolvedValue('not-failed');

    await expect(operations.retryFailedEvent('event-1')).rejects.toThrow(
      ConflictException,
    );
  });
});
