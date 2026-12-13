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
import { EventStatistics } from '../storage/event-statistics.js';
import { OperationsController } from './operations.controller.js';
import { OperationsService } from './operations.service.js';

describe('OperationsController', () => {
  let app: INestApplication;
  const statistics = { readQueue: vi.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OperationsController],
      providers: [
        OperationsService,
        { provide: EventStatistics, useValue: statistics },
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
