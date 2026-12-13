import { ConflictException, NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventRequeue } from '../storage/event-requeue.js';
import { EventStatistics } from '../storage/event-statistics.js';
import { OperationsService } from './operations.service.js';

const NOW = new Date('2026-12-12T10:00:00Z');

describe('OperationsService', () => {
  const statistics = { readQueue: vi.fn() };
  const requeue = { requeueFailed: vi.fn() };
  const operations = new OperationsService(
    statistics as unknown as EventStatistics,
    requeue as unknown as EventRequeue,
  );

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives the counts and the age in whole seconds of the oldest pending event', async () => {
    statistics.readQueue.mockResolvedValue({
      pending: 7,
      processing: 3,
      failed: 1,
      oldestPendingReceivedAt: new Date('2026-12-12T09:58:29.500Z'),
    });

    const stats = await operations.getQueueStats();

    expect(stats).toEqual({
      pending: 7,
      processing: 3,
      failed: 1,
      oldestPendingAgeSeconds: 90,
    });
  });

  it('has no age when nothing is pending', async () => {
    statistics.readQueue.mockResolvedValue({
      pending: 0,
      processing: 0,
      failed: 0,
      oldestPendingReceivedAt: null,
    });

    const stats = await operations.getQueueStats();

    expect(stats.oldestPendingAgeSeconds).toBeNull();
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

  it('never gives a negative age when the clocks differ', async () => {
    statistics.readQueue.mockResolvedValue({
      pending: 1,
      processing: 0,
      failed: 0,
      oldestPendingReceivedAt: new Date('2026-12-12T10:00:05Z'),
    });

    const stats = await operations.getQueueStats();

    expect(stats.oldestPendingAgeSeconds).toBe(0);
  });
});
