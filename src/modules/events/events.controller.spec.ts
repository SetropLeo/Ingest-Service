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
import { configureApp } from '../../app.setup.js';
import { EventsController } from './events.controller.js';
import { EventsRepository } from './repositories/events.repository.js';
import { EventResults } from './repositories/event-results.js';
import { EventsService } from './events.service.js';

const validEvent = {
  patientId: 'p-secret-1',
  type: 'heart-rate',
  data: { bpm: 72, nested: { empty: {} } },
  ts: '2026-12-12T10:00:00Z',
};

describe('EventsController', () => {
  let app: INestApplication;
  const repository = { store: vi.fn() };
  const results = { requeueFailed: vi.fn() };
  const logger = {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    verbose: vi.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [EventsController],
      providers: [
        EventsService,
        { provide: EventsRepository, useValue: repository },
        { provide: EventResults, useValue: results },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useLogger(logger);
    configureApp(app);
    await app.init();
  });

  beforeEach(() => {
    repository.store.mockReset();
    repository.store.mockResolvedValue(undefined);
    results.requeueFailed.mockReset();
    Object.values(logger).forEach((fn) => fn.mockClear());
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 202 with the id and stores the event', async () => {
    const response = await request(app.getHttpServer())
      .post('/events')
      .send(validEvent);

    expect(response.status).toBe(202);
    expect(response.body).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(repository.store).toHaveBeenCalledWith({
      _id: response.body.id,
      ...validEvent,
      ts: new Date('2026-12-12T10:00:00Z'),
      receivedAt: expect.any(Date),
    });
  });

  it('answers the same id for the same event sent again', async () => {
    const send = () =>
      request(app.getHttpServer()).post('/events').send(validEvent);

    const [first, second] = [await send(), await send()];

    expect(second.status).toBe(202);
    expect(second.body.id).toBe(first.body.id);
  });

  it('answers another id for another event', async () => {
    const send = (body: object) =>
      request(app.getHttpServer()).post('/events').send(body);

    const first = await send(validEvent);
    const second = await send({ ...validEvent, type: 'spo2' });

    expect(second.body.id).not.toBe(first.body.id);
  });

  it('keeps the content of data untouched', async () => {
    const data =
      '{"a":[],"b":{"$set":1,"c.d":2},"e":{},"n":null,"big":[1,{"z":{}}]}';
    const body = `{"patientId":"p","type":"t","ts":"2026-12-12T10:00:00Z","data":${data}}`;

    const response = await request(app.getHttpServer())
      .post('/events')
      .set('Content-Type', 'application/json')
      .send(body);

    expect(response.status).toBe(202);
    const stored = repository.store.mock.calls[0][0].data;
    expect(JSON.stringify(stored)).toBe(data);
  });

  it('accepts data as an empty object', async () => {
    const response = await request(app.getHttpServer())
      .post('/events')
      .send({ ...validEvent, data: {} });

    expect(response.status).toBe(202);
    expect(repository.store.mock.calls[0][0].data).toEqual({});
  });

  describe('returns 400 and stores nothing', () => {
    const { patientId, type, data, ts } = validEvent;

    it.each([
      ['missing patientId', { type, data, ts }],
      ['missing type', { patientId, data, ts }],
      ['missing data', { patientId, type, ts }],
      ['missing ts', { patientId, type, data }],
      ['empty patientId', { ...validEvent, patientId: '' }],
      ['empty type', { ...validEvent, type: '' }],
      ['patientId is not a string', { ...validEvent, patientId: 1 }],
      ['type is not a string', { ...validEvent, type: {} }],
      ['data is an array', { ...validEvent, data: [] }],
      ['data is null', { ...validEvent, data: null }],
      ['data is a string', { ...validEvent, data: 'x' }],
      ['ts is not a string', { ...validEvent, ts: 1765533600000 }],
      ['ts is not a date', { ...validEvent, ts: 'yesterday' }],
      ['ts has no time', { ...validEvent, ts: '2026-12-12' }],
      ['ts has no time zone', { ...validEvent, ts: '2026-12-12T10:00:00' }],
      [
        'ts is an impossible date',
        { ...validEvent, ts: '2026-02-30T10:00:00Z' },
      ],
      ['unknown field', { ...validEvent, extra: 'x' }],
    ])('%s', async (_name, body) => {
      const response = await request(app.getHttpServer())
        .post('/events')
        .send(body);

      expect(response.status).toBe(400);
      expect(repository.store).not.toHaveBeenCalled();
    });

    it('does not echo the values sent', async () => {
      const response = await request(app.getHttpServer())
        .post('/events')
        .send({ ...validEvent, ts: 'secret-ts-value' });

      expect(response.status).toBe(400);
      expect(JSON.stringify(response.body)).not.toContain('secret-ts-value');
    });
  });

  describe('when storing fails', () => {
    beforeEach(() => {
      const error = new Error('E11000 dup key {"patientId":"p-secret-1"}');
      error.name = 'MongoServerError';
      repository.store.mockRejectedValue(error);
    });

    it('returns 503', async () => {
      const response = await request(app.getHttpServer())
        .post('/events')
        .send(validEvent);

      expect(response.status).toBe(503);
    });

    it('logs the failure without clinical data', async () => {
      await request(app.getHttpServer()).post('/events').send(validEvent);

      const logged = JSON.stringify(
        Object.values(logger).flatMap((fn) => fn.mock.calls),
      );
      expect(logger.error).toHaveBeenCalled();
      expect(logged).toContain('MongoServerError');
      expect(logged).not.toContain('p-secret-1');
      expect(logged).not.toContain('bpm');
    });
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
