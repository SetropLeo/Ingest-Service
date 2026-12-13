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

const WORKER_CONCURRENCY = 5;
const ORDERING_WINDOW_MS = 800;
const WAIT = { timeout: 10_000, interval: 50 };

interface Call {
  id: string;
  patientId: string;
  number: number;
}

/**
 * Stands in for the slow system. It records the order of the calls and every
 * moment when two calls of the same patient were running together.
 */
class FakeExternalSystem extends ExternalSystem {
  readonly calls: Call[] = [];
  overlaps = 0;
  peakRunning = 0;
  private running = 0;
  private runningPerPatient = new Map<string, number>();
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
    this.calls.length = 0;
    this.overlaps = 0;
    this.peakRunning = 0;
    this.release();
  }

  async process(input: {
    id: string;
    patientId: string;
    data: Record<string, unknown>;
  }): Promise<ExternalSystemOutcome> {
    const { id, patientId } = input;
    this.calls.push({ id, patientId, number: Number(input.data.number) });
    this.enter(patientId);

    await this.gate;
    await sleep(30);

    this.leave(patientId);
    return { result: 'ok' };
  }

  private enter(patientId: string): void {
    const runningOfPatient = this.runningPerPatient.get(patientId) ?? 0;
    if (runningOfPatient > 0) {
      this.overlaps += 1;
    }
    this.runningPerPatient.set(patientId, runningOfPatient + 1);
    this.running += 1;
    this.peakRunning = Math.max(this.peakRunning, this.running);
  }

  private leave(patientId: string): void {
    const runningOfPatient = this.runningPerPatient.get(patientId) ?? 1;
    this.runningPerPatient.set(patientId, runningOfPatient - 1);
    this.running -= 1;
  }
}

describe('patient ordering (real MongoDB)', () => {
  const externalSystem = new FakeExternalSystem();
  const apps: INestApplication[] = [];
  let startApp: () => Promise<INestApplication>;
  let db: Connection;

  const send = async (
    app: INestApplication,
    patientId: string,
    number: number,
    sentTs = new Date(Date.UTC(2026, 11, 12, 10, 0, number)),
  ): Promise<string> => {
    const response = await request(app.getHttpServer()).post('/events').send({
      patientId,
      type: 'heart-rate',
      data: { number },
      ts: sentTs.toISOString(),
    });
    return response.body.id;
  };
  const count = (status: string) =>
    db.collection('events').countDocuments({ status });
  const waitForProcessed = (expected: number) =>
    vi.waitFor(
      async () => expect(await count('processed')).toBe(expected),
      WAIT,
    );
  const processedOrder = () => externalSystem.calls.map((call) => call.number);
  const stored = (id: string) => db.collection('events').findOne({ _id: id });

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
    process.env.ORDERING_WINDOW_MS = String(ORDERING_WINDOW_MS);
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

  it('processes the shuffled events of a patient in the order of their ts', async () => {
    const app = await startApp();
    const shuffled = [4, 9, 1, 7, 2, 10, 5, 3, 8, 6];

    for (const number of shuffled) {
      await send(app, 'p1', number);
    }
    await waitForProcessed(10);

    expect(processedOrder()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(
      await db.collection('events').countDocuments({ outOfOrder: true }),
    ).toBe(0);
  });

  it('never runs two events of a patient together, with several instances', async () => {
    const apps = await Promise.all([startApp(), startApp(), startApp()]);
    const patients = Array.from({ length: 30 }, (_, index) => `p${index}`);
    const numbers = [1, 2, 3];
    const sends = patients.flatMap((patientId) =>
      numbers.map((number) =>
        send(apps[number % apps.length], patientId, number),
      ),
    );

    await Promise.all(sends);
    await waitForProcessed(90);

    expect(externalSystem.calls).toHaveLength(90);
    expect(externalSystem.overlaps).toBe(0);
  });

  it('runs different patients together, and a backlog does not hold the others', async () => {
    const app = await startApp();
    externalSystem.hold();

    await Promise.all(
      [1, 2, 3, 4, 5, 6].map((number) => send(app, 'backlog', number)),
    );
    await Promise.all(
      ['p1', 'p2', 'p3', 'p4'].map((patientId) => send(app, patientId, 1)),
    );
    await vi.waitFor(
      async () => expect(await count('processing')).toBe(WORKER_CONCURRENCY),
      WAIT,
    );

    const processing = await db
      .collection('events')
      .distinct('patientId', { status: 'processing' });
    expect(processing.sort((a, b) => a.localeCompare(b))).toEqual([
      'backlog',
      'p1',
      'p2',
      'p3',
      'p4',
    ]);

    externalSystem.release();
    await waitForProcessed(10);
    expect(externalSystem.overlaps).toBe(0);
  });

  it('processes and flags an event that arrives after a newer one was processed', async () => {
    const app = await startApp();
    const newerId = await send(app, 'p1', 5);
    await waitForProcessed(1);

    const lateId = await send(app, 'p1', 1);
    await waitForProcessed(2);

    expect(processedOrder()).toEqual([5, 1]);
    expect(await stored(newerId)).toMatchObject({ outOfOrder: false });
    expect(await stored(lateId)).toMatchObject({
      status: 'processed',
      outOfOrder: true,
    });
  });

  it('breaks a tie of ts by the id', async () => {
    const app = await startApp();
    const sameTs = new Date(Date.UTC(2026, 11, 12, 10, 0, 0));
    const ids = await Promise.all([
      send(app, 'p1', 1, sameTs),
      send(app, 'p1', 2, sameTs),
      send(app, 'p1', 3, sameTs),
    ]);

    await waitForProcessed(3);

    const idsInOrder = [...ids].sort();
    expect(externalSystem.calls.map((call) => call.id)).toEqual(idsInOrder);
    expect(
      await db.collection('events').countDocuments({ outOfOrder: true }),
    ).toBe(0);
  });

  it('takes the earliest event even when only a newer one finished waiting', async () => {
    const app = await startApp();
    const newerId = await send(app, 'p1', 5);
    await sleep(ORDERING_WINDOW_MS / 2);
    const olderId = await send(app, 'p1', 1);

    await waitForProcessed(2);

    expect(processedOrder()).toEqual([1, 5]);
    const newer = await stored(newerId);
    const older = await stored(olderId);
    const newerWaited = newer?.startedAt - newer?.receivedAt;
    const olderWaited = older?.startedAt - older?.receivedAt;
    expect(newerWaited).toBeGreaterThanOrEqual(ORDERING_WINDOW_MS);
    expect(olderWaited).toBeLessThan(ORDERING_WINDOW_MS);
    expect(older).toMatchObject({ outOfOrder: false });
    expect(newer).toMatchObject({ outOfOrder: false });
  });
});
