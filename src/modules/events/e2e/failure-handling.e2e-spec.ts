import { INestApplication } from '@nestjs/common';
import { setTimeout as sleep } from 'node:timers/promises';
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
import { createHarness, E2eHarness, WAIT } from './e2e-harness.js';

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 200;
const LEASE_DURATION_MS = 1500;
const EXTERNAL_SYSTEM_TIMEOUT_MS = 1000;

/**
 * Stands in for the external system. An event, told apart by `data.number`,
 * fails as many times as the test says, with a message that has clinical data
 * so a test can check that it is never stored.
 */
class FakeExternalSystem extends ExternalSystem {
  readonly calls: number[] = [];
  private readonly failuresLeft = new Map<number, number>();

  /** The event with this number fails this many times, then succeeds. */
  failTimes(number: number, times: number): void {
    this.failuresLeft.set(number, times);
  }

  reset(): void {
    this.calls.length = 0;
    this.failuresLeft.clear();
  }

  async process(input: {
    patientId: string;
    data: Record<string, unknown>;
  }): Promise<ExternalSystemOutcome> {
    const number = Number(input.data.number);
    this.calls.push(number);
    await sleep(10);

    const failuresLeft = this.failuresLeft.get(number) ?? 0;
    if (failuresLeft > 0) {
      this.failuresLeft.set(number, failuresLeft - 1);
      throw Object.assign(new Error(`failed for ${input.patientId}`), {
        name: 'FakeExternalError',
      });
    }

    return { result: 'ok' };
  }
}

describe('failure handling (real MongoDB)', () => {
  const externalSystem = new FakeExternalSystem();
  let harness: E2eHarness;
  let db: E2eHarness['db'];

  const events = () =>
    db.collection<{ _id: string; [field: string]: any }>('events');
  const stored = (id: string) => events().findOne({ _id: id });
  const waitForStatus = (id: string, status: string) =>
    vi.waitFor(
      async () => expect(await stored(id)).toMatchObject({ status }),
      WAIT,
    );
  const send = async (
    app: INestApplication,
    patientId: string,
    number: number,
  ): Promise<string> => {
    const response = await harness.send(app, {
      patientId,
      type: 'heart-rate',
      data: { number },
      ts: new Date(Date.UTC(2026, 11, 12, 10, 0, number)).toISOString(),
    });
    return response.body.id;
  };
  const retry = (app: INestApplication, id: string) =>
    request(app.getHttpServer()).post(`/v1/events/${id}/retry`);
  const stats = (app: INestApplication) =>
    request(app.getHttpServer()).get('/v1/events/stats');

  beforeAll(async () => {
    harness = await createHarness(
      {
        WORKER_CONCURRENCY: '5',
        WORKER_POLL_INTERVAL_MS: '50',
        ORDERING_WINDOW_MS: '0',
        LEASE_DURATION_MS: String(LEASE_DURATION_MS),
        EXTERNAL_SYSTEM_TIMEOUT_MS: String(EXTERNAL_SYSTEM_TIMEOUT_MS),
        RETRY_DELAY_MS: String(RETRY_DELAY_MS),
        MAX_ATTEMPTS: String(MAX_ATTEMPTS),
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

  it('processes an event on a later attempt after a temporary failure', async () => {
    const app = await harness.startApp();
    externalSystem.failTimes(1, 2);

    const id = await send(app, 'p1', 1);
    await waitForStatus(id, 'processed');

    expect(await stored(id)).toMatchObject({
      attempts: 3,
      lastError: 'FakeExternalError',
    });
    expect(externalSystem.calls).toEqual([1, 1, 1]);
  });

  it('fails an event for good, holds its patient and leaves the others running', async () => {
    const app = await harness.startApp();
    externalSystem.failTimes(1, Infinity);

    const failedId = await send(app, 'p1', 1);
    const waitingId = await send(app, 'p1', 2);
    const otherId = await send(app, 'p2', 3);
    await waitForStatus(failedId, 'failed');
    await waitForStatus(otherId, 'processed');
    await sleep(RETRY_DELAY_MS * 3);

    const failed = await stored(failedId);
    expect(failed).toMatchObject({
      status: 'failed',
      attempts: MAX_ATTEMPTS,
      lastError: 'FakeExternalError',
      failedAt: expect.any(Date),
    });
    expect(JSON.stringify(failed)).not.toContain('failed for p1');
    expect(await stored(waitingId)).toMatchObject({ status: 'pending' });
    expect(externalSystem.calls).not.toContain(2);
    const response = await stats(app);
    expect(response.body).toMatchObject({
      pending: 1,
      processing: 0,
      failed: 1,
    });
  });

  it('puts a failed event back with the retry route and runs the queue of the patient in order', async () => {
    const app = await harness.startApp();
    externalSystem.failTimes(1, Infinity);
    const failedId = await send(app, 'p1', 1);
    const waitingId = await send(app, 'p1', 2);
    await waitForStatus(failedId, 'failed');
    externalSystem.failTimes(1, 0);
    externalSystem.calls.length = 0;

    const response = await retry(app, failedId);

    expect(response.status).toBe(202);
    expect(response.body).toEqual({ id: failedId });
    await waitForStatus(waitingId, 'processed');
    expect(externalSystem.calls).toEqual([1, 2]);
    const requeued = await stored(failedId);
    expect(requeued).toMatchObject({ status: 'processed', attempts: 1 });
    expect(requeued).not.toHaveProperty('lastError');
    expect(requeued).not.toHaveProperty('failedAt');
  });

  it('answers 404 for an unknown event and 409 for one that did not fail', async () => {
    const app = await harness.startApp();
    const processedId = await send(app, 'p1', 1);
    await waitForStatus(processedId, 'processed');

    const unknown = await retry(app, 'unknown');
    const notFailed = await retry(app, processedId);

    expect(unknown.status).toBe(404);
    expect(notFailed.status).toBe(409);
    expect(await stored(processedId)).toMatchObject({ status: 'processed' });
  });

  it('fails without calling the system an event that was taken more times than allowed, after crashes', async () => {
    const app = await harness.startApp();
    await events().insertOne({
      _id: 'crashing',
      patientId: 'p1',
      type: 'heart-rate',
      data: { number: 9 },
      ts: new Date(),
      receivedAt: new Date(Date.now() - 60_000),
      duplicates: 0,
      status: 'processing',
      attempts: MAX_ATTEMPTS,
      startedAt: new Date(Date.now() - 60_000),
      leaseToken: 'token-of-the-dead-worker',
      leaseExpiresAt: new Date(Date.now() - 1000),
    });

    await waitForStatus('crashing', 'failed');

    expect(await stored('crashing')).toMatchObject({
      attempts: MAX_ATTEMPTS + 1,
    });
    expect(externalSystem.calls).toEqual([]);
    expect((await stats(app)).body.failed).toBe(1);
  });

  it('refuses a processing event next to a failed one of the same patient', async () => {
    await harness.startApp();
    const base = {
      patientId: 'p1',
      type: 'heart-rate',
      data: {},
      ts: new Date(),
      receivedAt: new Date(),
      duplicates: 0,
      attempts: 1,
    };
    await events().insertOne({ ...base, _id: 'a', status: 'failed' });

    const second = events().insertOne({
      ...base,
      _id: 'b',
      status: 'processing',
    });

    await expect(second).rejects.toMatchObject({ code: 11000 });
    await expect(
      events().insertOne({ ...base, _id: 'c', status: 'pending' }),
    ).resolves.toBeDefined();
  });
});
