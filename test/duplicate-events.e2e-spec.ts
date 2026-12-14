import { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { EventWorker } from '../src/modules/events/processing/event-worker.js';
import { createHarness, E2eHarness } from './e2e-harness.js';

const event = {
  patientId: 'p1',
  type: 'heart-rate',
  data: { bpm: 72, nested: { a: 1, b: [1, 2] } },
  ts: '2026-12-12T10:00:00Z',
};

describe('duplicate events (real MongoDB)', () => {
  let harness: E2eHarness;
  let app: INestApplication;

  const send = (body: object) => harness.send(app, body);
  const stored = () => harness.db.collection('events').find().toArray();

  beforeAll(async () => {
    // The worker would change the status of the stored events under test.
    harness = await createHarness({}, [{ provider: EventWorker, value: {} }]);
    app = await harness.startApp();
  });

  beforeEach(async () => {
    await harness.db.collection('events').deleteMany({});
  });

  afterAll(async () => {
    await harness?.close();
  });

  it('stores 50 simultaneous sends once and counts the 49 repeats', async () => {
    const responses = await Promise.all(
      Array.from({ length: 50 }, () => send(event)),
    );

    expect(responses.map((r) => r.status)).toEqual(Array(50).fill(202));
    expect(new Set(responses.map((r) => r.body.id)).size).toBe(1);
    const documents = await stored();
    expect(documents).toHaveLength(1);
    expect(documents[0]._id).toBe(responses[0].body.id);
    expect(documents[0].duplicates).toBe(49);
  });

  it('keeps the first arrival untouched when the event is sent again', async () => {
    await send(event);
    const [first] = await stored();
    await send(event);
    const [second] = await stored();

    expect(second).toEqual({ ...first, duplicates: 1 });
  });

  it('stores one document when only the notation differs', async () => {
    const responses = [
      await send(event),
      await send({
        ...event,
        data: { nested: { b: [1, 2], a: 1 }, bpm: 72 },
        ts: '2026-12-12T07:00:00-03:00',
      }),
    ];

    expect(responses[1].body.id).toBe(responses[0].body.id);
    expect(await stored()).toHaveLength(1);
  });

  it.each([
    ['patientId', { patientId: 'p2' }],
    ['type', { type: 'spo2' }],
    ['ts', { ts: '2026-12-12T10:00:01Z' }],
    ['data', { data: { ...event.data, bpm: 73 } }],
    ['order of an array', { data: { nested: { a: 1, b: [2, 1] }, bpm: 72 } }],
  ])('stores separate documents when %s differs', async (_name, change) => {
    await send(event);
    await send({ ...event, ...change });

    const documents = await stored();
    expect(documents).toHaveLength(2);
    expect(documents.map((d) => d.duplicates)).toEqual([0, 0]);
  });

  it('stores separate documents when events differ only below the millisecond', async () => {
    await send({ ...event, ts: '2026-12-12T10:00:00.1231Z' });
    await send({ ...event, ts: '2026-12-12T10:00:00.1239Z' });

    expect(await stored()).toHaveLength(2);
  });
});
