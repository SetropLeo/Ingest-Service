import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MongooseHealthIndicator, TerminusModule } from '@nestjs/terminus';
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
import { configureApp } from '../../app.setup.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  let app: INestApplication;
  const withTimeout = vi.fn();
  const mongoose = { pingCheck: vi.fn(() => ({ withTimeout })) };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TerminusModule],
      controllers: [HealthController],
    })
      .overrideProvider(MongooseHealthIndicator)
      .useValue(mongoose)
      .compile();

    app = moduleRef.createNestApplication();
    app.useLogger(false);
    configureApp(app);
    await app.init();
  });

  beforeEach(() => {
    mongoose.pingCheck.mockClear();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /v1/livez', () => {
    it('returns 200 without checking MongoDB, even when it is down', async () => {
      withTimeout.mockResolvedValue({
        mongodb: { status: 'down', message: 'Not connected to database' },
      });

      const response = await request(app.getHttpServer()).get('/v1/livez');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ status: 'ok' });
      expect(mongoose.pingCheck).not.toHaveBeenCalled();
    });
  });

  describe('GET /v1/healthz', () => {
    it('returns 200 when the MongoDB ping is up', async () => {
      withTimeout.mockResolvedValue({ mongodb: { status: 'up' } });

      const response = await request(app.getHttpServer()).get('/v1/healthz');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
    });

    it('returns 503 when the MongoDB ping is down', async () => {
      withTimeout.mockResolvedValue({
        mongodb: { status: 'down', message: 'Not connected to database' },
      });

      const response = await request(app.getHttpServer()).get('/v1/healthz');

      expect(response.status).toBe(503);
      expect(response.body.status).toBe('error');
    });
  });
});
