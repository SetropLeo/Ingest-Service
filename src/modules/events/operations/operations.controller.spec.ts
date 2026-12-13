import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { configureApp } from '../../../app.setup.js';
import { EventRequeue } from '../storage/event-requeue.js';
import { EventStatistics } from '../storage/event-statistics.js';
import { OperationsController } from './operations.controller.js';
import { OperationsService } from './operations.service.js';

describe('OperationsController', () => {
  let app: INestApplication;
  const statistics = { readQueue: vi.fn() };
  const requeue = { requeueFailed: vi.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OperationsController],
      providers: [
        OperationsService,
        { provide: EventStatistics, useValue: statistics },
        { provide: EventRequeue, useValue: requeue },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    vi.resetAllMocks();
    statistics.readQueue.mockResolvedValue({
      pending: 2,
      processing: 1,
      failed: 0,
      oldestPendingReceivedAt: null,
    });
  });

  describe('POST /v1/events/:id/retry', () => {
    it.each([
      ['requeued', 202],
      ['not-found', 404],
      ['not-failed', 409],
    ])('answers %s with %i', async (result, status) => {
      requeue.requeueFailed.mockResolvedValue(result);

      const response = await request(app.getHttpServer()).post(
        '/v1/events/event-1/retry',
      );

      expect(response.status).toBe(status);
      expect(requeue.requeueFailed).toHaveBeenCalledWith('event-1');
    });

    it('answers 202 with the id and nothing else', async () => {
      requeue.requeueFailed.mockResolvedValue('requeued');

      const response = await request(app.getHttpServer()).post(
        '/v1/events/event-1/retry',
      );

      expect(response.body).toEqual({ id: 'event-1' });
    });

    it('is only under /v1', async () => {
      const response = await request(app.getHttpServer()).post(
        '/events/event-1/retry',
      );

      expect(response.status).toBe(404);
      expect(requeue.requeueFailed).not.toHaveBeenCalled();
    });
  });

  describe('GET /v1/events/stats', () => {
    it('answers 200 with the counts and no patient data', async () => {
      const response = await request(app.getHttpServer()).get(
        '/v1/events/stats',
      );

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        pending: 2,
        processing: 1,
        failed: 0,
        oldestPendingAgeSeconds: null,
      });
    });

    it('is only under /v1', async () => {
      const response = await request(app.getHttpServer()).get('/events/stats');

      expect(response.status).toBe(404);
    });
  });
});
