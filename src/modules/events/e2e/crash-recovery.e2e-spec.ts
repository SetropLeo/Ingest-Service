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

const WORKER_CONCURRENCY = 5;
const LEASE_DURATION_MS = 1500;
const EXTERNAL_SYSTEM_TIMEOUT_MS = 1000;

/**
 * Stands in for the slow system. Each call answers with the number of the call,
 * or fails, after the gate of that call opens, so a test decides who finishes
 * first and how.
 */
class FakeExternalSystem extends ExternalSystem {
  readonly calls: string[] = [];
  private holdUntilReleased = false;
  private readonly gates: Array<() => void> = [];
  private readonly failingCalls = new Set<number>();

  /** The next calls wait until `release` is called for them. */
  holdCalls(): void {
    this.holdUntilReleased = true;
  }

  /** Lets the call with this position (1 is the first) answer. */
  release(callNumber: number): void {
    this.gates[callNumber - 1]();
  }

  /** Lets the call with this position fail. */
  releaseWithFailure(callNumber: number): void {
    this.failingCalls.add(callNumber);
    this.release(callNumber);
  }

  reset(): void {
    this.calls.length = 0;
    this.gates.length = 0;
    this.failingCalls.clear();
    this.holdUntilReleased = false;
  }

  async process(input: { id: string }): Promise<ExternalSystemOutcome> {
    this.calls.push(input.id);
    const callNumber = this.calls.length;

    if (this.holdUntilReleased) {
      await new Promise<void>((resolve) => {
        this.gates[callNumber - 1] = resolve;
      });
    }
    await sleep(10);

    if (this.failingCalls.has(callNumber)) {
      throw new Error(`call-${callNumber} failed`);
    }

    return { result: `call-${callNumber}` };
  }
}

describe('crash recovery (real MongoDB)', () => {
  const externalSystem = new FakeExternalSystem();
  let harness: E2eHarness;
  let db: E2eHarness['db'];

  const events = () =>
    db.collection<{ _id: string; [field: string]: any }>('events');
  const count = (status: string) => events().countDocuments({ status });
  const waitForProcessed = (expected: number) =>
    vi.waitFor(
      async () => expect(await count('processed')).toBe(expected),
      WAIT,
    );
  const stored = (id: string) => events().findOne({ _id: id });

  /** An event a worker took and then died, or is still working on. */
  const insertProcessing = (
    id: string,
    patientId: string,
    leaseExpiresInMs: number,
  ) =>
    events().insertOne({
      _id: id,
      patientId,
      type: 'heart-rate',
      data: {},
      ts: new Date(Date.UTC(2026, 11, 12, 10, 0, Number(id))),
      receivedAt: new Date(Date.now() - 60_000),
      duplicates: 0,
      status: 'processing',
      attempts: 1,
      startedAt: new Date(Date.now() - 60_000),
      leaseToken: 'token-of-the-dead-worker',
      leaseExpiresAt: new Date(Date.now() + leaseExpiresInMs),
    });

  /** An event that has been waiting, so it can start at once. */
  const insertPending = (id: string, patientId: string) =>
    events().insertOne({
      _id: id,
      patientId,
      type: 'heart-rate',
      data: {},
      ts: new Date(Date.UTC(2026, 11, 12, 10, 0, Number(id))),
      receivedAt: new Date(Date.now() - 60_000),
      duplicates: 0,
      status: 'pending',
      attempts: 0,
    });

  beforeAll(async () => {
    harness = await createHarness(
      {
        WORKER_CONCURRENCY: String(WORKER_CONCURRENCY),
        WORKER_POLL_INTERVAL_MS: '50',
        ORDERING_WINDOW_MS: '0',
        LEASE_DURATION_MS: String(LEASE_DURATION_MS),
        EXTERNAL_SYSTEM_TIMEOUT_MS: String(EXTERNAL_SYSTEM_TIMEOUT_MS),
      },
      [{ provider: ExternalSystem, value: externalSystem }],
    );
    db = harness.db;
  });

  beforeEach(async () => {
    externalSystem.reset();
    await events().deleteMany({});
  });

  afterEach(async () => {
    await harness.closeApps();
  });

  afterAll(async () => {
    await harness?.close();
  });

  it('processes an event abandoned with an expired lease, on the second attempt', async () => {
    await insertProcessing('1', 'p1', -1000);

    await harness.startApp();
    await waitForProcessed(1);

    expect(await stored('1')).toMatchObject({
      status: 'processed',
      attempts: 2,
      outcome: { result: 'call-1' },
    });
    expect(externalSystem.calls).toEqual(['1']);
  });

  it('does not take an event whose lease is still valid', async () => {
    await insertProcessing('1', 'p1', 60_000);

    await harness.startApp();
    await sleep(600);

    expect(await stored('1')).toMatchObject({
      status: 'processing',
      attempts: 1,
      leaseToken: 'token-of-the-dead-worker',
    });
    expect(externalSystem.calls).toEqual([]);
  });

  it('keeps the result of the worker that holds the lease when a worker that lost it answers later', async () => {
    externalSystem.holdCalls();
    const app = await harness.startApp();
    const response = await harness.send(app, {
      patientId: 'p1',
      type: 'heart-rate',
      data: {},
      ts: '2026-12-12T10:00:00Z',
    });
    await vi.waitFor(() => expect(externalSystem.calls).toHaveLength(1), WAIT);

    await events().updateOne(
      { _id: response.body.id },
      { $set: { leaseExpiresAt: new Date(Date.now() - 1000) } },
    );
    await vi.waitFor(() => expect(externalSystem.calls).toHaveLength(2), WAIT);

    externalSystem.release(1);
    await sleep(300);
    expect(await stored(response.body.id)).toMatchObject({
      status: 'processing',
    });

    externalSystem.release(2);
    await waitForProcessed(1);
    expect(await stored(response.body.id)).toMatchObject({
      attempts: 2,
      outcome: { result: 'call-2' },
    });
  });

  it('leaves the event of the worker that holds the lease untouched when a worker that lost it fails later', async () => {
    externalSystem.holdCalls();
    const app = await harness.startApp();
    const response = await harness.send(app, {
      patientId: 'p1',
      type: 'heart-rate',
      data: {},
      ts: '2026-12-12T10:00:00Z',
    });
    await vi.waitFor(() => expect(externalSystem.calls).toHaveLength(1), WAIT);
    await events().updateOne(
      { _id: response.body.id },
      { $set: { leaseExpiresAt: new Date(Date.now() - 1000) } },
    );
    await vi.waitFor(() => expect(externalSystem.calls).toHaveLength(2), WAIT);
    const takenOver = await stored(response.body.id);

    externalSystem.releaseWithFailure(1);
    await sleep(300);
    expect(await stored(response.body.id)).toEqual(takenOver);

    externalSystem.release(2);
    await waitForProcessed(1);
    const processed = await stored(response.body.id);
    expect(processed).toMatchObject({
      attempts: 2,
      outcome: { result: 'call-2' },
    });
    expect(processed).not.toHaveProperty('lastError');
  });

  it('calls the external system once when two instances race for an abandoned event', async () => {
    const ids = ['1', '2', '3', '4', '5', '6'];
    for (const id of ids) {
      await insertProcessing(id, `p${id}`, -1000);
    }

    await Promise.all([harness.startApp(), harness.startApp()]);
    await waitForProcessed(ids.length);
    await sleep(300);

    expect([...externalSystem.calls].sort()).toEqual(ids);
    const attempts = await events().distinct('attempts');
    expect(attempts).toEqual([2]);
  });

  it('keeps the order of the patient: a later event does not pass an abandoned one', async () => {
    await insertProcessing('1', 'p1', -1000);
    await insertPending('2', 'p1');

    await harness.startApp();
    await waitForProcessed(2);

    expect(externalSystem.calls).toEqual(['1', '2']);
    const first = await stored('1');
    const second = await stored('2');
    expect(second?.startedAt.getTime()).toBeGreaterThanOrEqual(
      first?.processedAt.getTime(),
    );
  });

  it('finishes the running events and takes no more when the application is closed', async () => {
    externalSystem.holdCalls();
    const app = await harness.startApp();
    for (const number of [1, 2, 3, 4, 5, 6, 7]) {
      await harness.send(app, {
        patientId: `p${number}`,
        type: 'heart-rate',
        data: {},
        ts: new Date(Date.UTC(2026, 11, 12, 10, 0, number)).toISOString(),
      });
    }
    await vi.waitFor(
      () => expect(externalSystem.calls).toHaveLength(WORKER_CONCURRENCY),
      WAIT,
    );

    const closing = harness.closeApps();
    await sleep(300);
    for (let call = 1; call <= WORKER_CONCURRENCY; call++) {
      externalSystem.release(call);
    }
    await closing;

    expect(await count('processing')).toBe(0);
    expect(await count('processed')).toBe(WORKER_CONCURRENCY);
    expect(await count('pending')).toBe(2);
  });
});
