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
import { EventResults } from '../repositories/event-results.js';
import { OperationsController } from './operations.controller.js';
import { OperationsService } from './operations.service.js';

describe('OperationsController', () => {
  let app: INestApplication;
  const results = { requeueFailed: vi.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OperationsController],
      providers: [
        OperationsService,
        { provide: EventResults, useValue: results },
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
  });

  describe('POST /events/:id/retry', () => {
    it.each([
      ['requeued', 202],
      ['not-found', 404],
      ['not-failed', 409],
    ])('answers %s with %i', async (result, status) => {
      results.requeueFailed.mockResolvedValue(result);

      const response = await request(app.getHttpServer()).post(
        '/events/event-1/retry',
      );

      expect(response.status).toBe(status);
      expect(results.requeueFailed).toHaveBeenCalledWith('event-1');
    });

    it('answers 202 with the id and nothing else', async () => {
      results.requeueFailed.mockResolvedValue('requeued');

      const response = await request(app.getHttpServer()).post(
        '/events/event-1/retry',
      );

      expect(response.body).toEqual({ id: 'event-1' });
    });
  });
});
