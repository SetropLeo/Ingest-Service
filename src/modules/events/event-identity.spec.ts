import { describe, expect, it } from 'vitest';
import { eventIdentity } from './event-identity.js';

type Fields = {
  patientId: string;
  type: string;
  data: Record<string, unknown>;
  ts: string;
};

const event: Fields = {
  patientId: 'p1',
  type: 'heart-rate',
  data: { bpm: 72, nested: { a: 1, b: [1, 2] } },
  ts: '2026-12-12T10:00:00Z',
};

const identityWith = (change: Partial<Fields>) =>
  eventIdentity({ ...event, ...change });

describe('eventIdentity', () => {
  it('returns a SHA-256 hex digest', () => {
    expect(eventIdentity(event)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is the same for the same content', () => {
    expect(identityWith({})).toBe(eventIdentity(event));
  });

  describe('is the same when only the notation differs', () => {
    it.each([
      [
        'keys in another order, at any depth',
        { data: { nested: { b: [1, 2], a: 1 }, bpm: 72 } },
      ],
      ['another time zone', { ts: '2026-12-12T07:00:00-03:00' }],
      [
        'another ts notation of the same instant',
        { ts: '2026-12-12T10:00:00.000Z' },
      ],
    ])('%s', (_name, change) => {
      expect(identityWith(change)).toBe(eventIdentity(event));
    });

    it('treats .1 and .100 as the same instant', () => {
      expect(identityWith({ ts: '2026-12-12T10:00:00.1Z' })).toBe(
        identityWith({ ts: '2026-12-12T10:00:00.100Z' }),
      );
    });

    it('treats a fraction in another zone as the same instant', () => {
      expect(identityWith({ ts: '2026-12-12T10:00:00.1231Z' })).toBe(
        identityWith({ ts: '2026-12-12T07:00:00.12310-03:00' }),
      );
    });
  });

  describe('differs when the content differs', () => {
    it.each([
      ['patientId', { patientId: 'p2' }],
      ['type', { type: 'spo2' }],
      ['ts', { ts: '2026-12-12T10:00:01Z' }],
      ['a value in data', { data: { ...event.data, bpm: 73 } }],
      ['a key in data', { data: { ...event.data, extra: 1 } }],
      [
        'the order of an array',
        { data: { ...event.data, nested: { a: 1, b: [2, 1] } } },
      ],
      [
        'a number and its text',
        { data: { bpm: '72', nested: event.data.nested } },
      ],
      ['null and an empty object', { data: { x: null } }],
    ])('%s', (_name, change) => {
      expect(identityWith(change)).not.toBe(eventIdentity(event));
    });

    it('differs below the millisecond', () => {
      expect(identityWith({ ts: '2026-12-12T10:00:00.1231Z' })).not.toBe(
        identityWith({ ts: '2026-12-12T10:00:00.1239Z' }),
      );
    });

    it('does not confuse where one field ends and the next begins', () => {
      expect(identityWith({ patientId: 'ab', type: 'c' })).not.toBe(
        identityWith({ patientId: 'a', type: 'bc' }),
      );
    });

    it('does not confuse a key with its value', () => {
      expect(identityWith({ data: { a: 'b' } })).not.toBe(
        identityWith({ data: { 'a"b': '' } }),
      );
    });
  });

  it('does not throw on deeply nested data', () => {
    let data: Record<string, unknown> = {};
    for (let i = 0; i < 300; i++) data = { n: data };
    expect(eventIdentity({ ...event, data })).toMatch(/^[0-9a-f]{64}$/);
  });
});
