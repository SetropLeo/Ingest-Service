import { INestApplication } from '@nestjs/common';
import { setTimeout as sleep } from 'node:timers/promises';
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
import { createHarness, E2eHarness, WAIT } from './e2e-harness.js';

const WORKER_CONCURRENCY = 3;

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
  let harness: E2eHarness;
  let db: E2eHarness['db'];

  const send = (app: INestApplication, number: number) =>
    harness.send(app, {
      patientId: `p${number}`,
      type: 'heart-rate',
      data: { number },
      ts: new Date(Date.UTC(2026, 11, 12, 10, 0, number)).toISOString(),
    });
  const count = (status: string) =>
    db.collection('events').countDocuments({ status });

  beforeAll(async () => {
    harness = await createHarness(
      {
        WORKER_CONCURRENCY: String(WORKER_CONCURRENCY),
        WORKER_POLL_INTERVAL_MS: '50',
        ORDERING_WINDOW_MS: '0',
      },
      [{ provider: ExternalSystem, value: externalSystem }],
    );
    db = harness.db;
  });

  beforeEach(async () => {
    externalSystem.reset();
    await db.collection('events').deleteMany({});
  });

  afterEach(async () => {
    await harness.closeApps();
  });

  afterAll(async () => {
    await harness?.close();
  });

  it('creates the indexes that find the next event and keep one per patient', async () => {
    await harness.startApp();

    const indexes = await db.collection('events').indexes();

    expect(indexes).toContainEqual(
      expect.objectContaining({
        name: 'one_busy_event_per_patient',
        key: { patientId: 1 },
        unique: true,
        partialFilterExpression: { status: { $in: ['processing', 'failed'] } },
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
    expect(indexes).toContainEqual(
      expect.objectContaining({
        name: 'processing_by_lease_expiry',
        key: { leaseExpiresAt: 1 },
        partialFilterExpression: { status: 'processing' },
      }),
    );
    expect(indexes).toContainEqual(
      expect.objectContaining({
        name: 'pending_by_arrival',
        key: { receivedAt: 1 },
        partialFilterExpression: { status: 'pending' },
      }),
    );
  });

  it('takes an event from pending to processed with its outcome and times', async () => {
    const app = await harness.startApp();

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
      attempts: 1,
      outcome: { result: 'ok' },
    });
    expect(stored?.leaseToken).toEqual(expect.any(String));
    expect(stored?.leaseExpiresAt).toBeInstanceOf(Date);
    expect(stored?.startedAt).toBeInstanceOf(Date);
    expect(stored?.processedAt).toBeInstanceOf(Date);
    expect(stored?.startedAt.getTime()).toBeLessThanOrEqual(
      stored?.processedAt.getTime(),
    );
  });

  it('answers a send quickly while every slot is busy', async () => {
    const app = await harness.startApp();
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
    const [firstApp] = await Promise.all([
      harness.startApp(),
      harness.startApp(),
    ]);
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
