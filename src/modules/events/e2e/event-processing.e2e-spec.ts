import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import mongoose, { Connection } from 'mongoose';
import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  ExternalSystem,
  ExternalSystemOutcome,
} from '../../../infrastructure/external-system/external-system.js';

// Runs against a real MongoDB, in a database of its own that is dropped at the end.
const mongoUrl = process.env.E2E_MONGODB_URL ?? 'mongodb://127.0.0.1:27017';

const WORKER_CONCURRENCY = 3;
const WAIT = { timeout: 10_000, interval: 50 };

/** Stands in for the slow system: counts the calls by event id and can be held. */
class FakeExternalSystem extends ExternalSystem {
  readonly calls = new Map<string, number>();
  private gate: Promise<void> = Promise.resolve();
  private openGate: () => void = () => undefined;

  hold(): void {
    this.gate = new Promise((resolve) => {
      this.openGate = resolve;
    });
  }

  release(): void {
    this.openGate();
  }

  reset(): void {
    this.calls.clear();
    this.release();
  }

  async process(input: { id: string }): Promise<ExternalSystemOutcome> {
    const previousCalls = this.calls.get(input.id) ?? 0;
    this.calls.set(input.id, previousCalls + 1);

    await this.gate;
    await sleep(10);

    return { result: 'ok' };
  }
}

describe('event processing (real MongoDB)', () => {
  const externalSystem = new FakeExternalSystem();
  const apps: INestApplication[] = [];
  let startApp: () => Promise<INestApplication>;
  let db: Connection;

  const send = (app: INestApplication, number: number) =>
    request(app.getHttpServer())
      .post('/events')
      .send({
        patientId: `p${number}`,
        type: 'heart-rate',
        data: { number },
        ts: new Date(Date.UTC(2026, 11, 12, 10, 0, number)).toISOString(),
      });
  const count = (status: string) =>
    db.collection('events').countDocuments({ status });

  beforeAll(async () => {
    const uri = `${mongoUrl}/ingest-e2e-${randomUUID()}`;
    try {
      db = await mongoose
        .createConnection(uri, { serverSelectionTimeoutMS: 2000 })
        .asPromise();
    } catch {
      throw new Error(
        `MongoDB is not reachable at ${mongoUrl}. Start it with "docker compose up -d mongo" or set E2E_MONGODB_URL.`,
      );
    }

    process.env.MONGODB_URI = uri;
    process.env.WORKER_CONCURRENCY = String(WORKER_CONCURRENCY);
    process.env.WORKER_POLL_INTERVAL_MS = '50';
    process.env.ORDERING_WINDOW_MS = '0';
    // Imported only now, because the configuration is read when the module loads.
    const { AppModule } = await import('../../../app.module.js');
    const { configureApp } = await import('../../../app.setup.js');

    startApp = async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(ExternalSystem)
        .useValue(externalSystem)
        .compile();
      const app = moduleRef.createNestApplication();
      configureApp(app);
      await app.listen(0);
      apps.push(app);
      return app;
    };
  });

  beforeEach(async () => {
    externalSystem.reset();
    await db.collection('events').deleteMany({});
  });

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  afterAll(async () => {
    await db?.dropDatabase();
    await db?.close();
  });

  it('creates the indexes that find the next event and keep one per patient', async () => {
    await startApp();

    const indexes = await db.collection('events').indexes();

    expect(indexes).toContainEqual(
      expect.objectContaining({
        name: 'one_processing_event_per_patient',
        key: { patientId: 1 },
        unique: true,
        partialFilterExpression: { status: 'processing' },
      }),
    );
    expect(indexes).toContainEqual(
      expect.objectContaining({
        name: 'patient_status_ts_id',
        key: { patientId: 1, status: 1, ts: 1, _id: 1 },
      }),
    );
    expect(indexes).toContainEqual(
      expect.objectContaining({
        name: 'pending_by_patient_and_arrival',
        key: { patientId: 1, receivedAt: 1 },
        partialFilterExpression: { status: 'pending' },
      }),
    );
  });

  it('takes an event from pending to processed with its outcome and times', async () => {
    const app = await startApp();

    const response = await send(app, 1);
    await vi.waitFor(
      async () => expect(await count('processed')).toBe(1),
      WAIT,
    );

    const stored = await db
      .collection('events')
      .findOne({ _id: response.body.id });
    expect(stored).toMatchObject({
      status: 'processed',
      outcome: { result: 'ok' },
    });
    expect(stored?.startedAt).toBeInstanceOf(Date);
    expect(stored?.processedAt).toBeInstanceOf(Date);
    expect(stored?.startedAt.getTime()).toBeLessThanOrEqual(
      stored?.processedAt.getTime(),
    );
  });

  it('answers a send quickly while every slot is busy', async () => {
    const app = await startApp();
    externalSystem.hold();

    await Promise.all([1, 2, 3, 4, 5].map((number) => send(app, number)));
    await vi.waitFor(
      async () => expect(await count('processing')).toBe(WORKER_CONCURRENCY),
      WAIT,
    );
    const startedAt = performance.now();
    const response = await send(app, 6);
    const elapsedMilliseconds = performance.now() - startedAt;

    expect(response.status).toBe(202);
    expect(elapsedMilliseconds).toBeLessThan(500);
    expect(await count('pending')).toBe(3);

    externalSystem.release();
    await vi.waitFor(
      async () => expect(await count('processed')).toBe(6),
      WAIT,
    );
  });

  it('processes each event once when two instances share the database', async () => {
    const [firstApp] = await Promise.all([startApp(), startApp()]);
    const numbers = Array.from({ length: 40 }, (_, index) => index);

    await Promise.all(numbers.map((number) => send(firstApp, number)));
    await vi.waitFor(
      async () => expect(await count('processed')).toBe(40),
      WAIT,
    );

    expect(externalSystem.calls.size).toBe(40);
    expect([...externalSystem.calls.values()]).toEqual(Array(40).fill(1));
  });
});
