import { describe, expect, it } from 'vitest';
import { isOutOfOrder } from './out-of-order.js';

const event = { _id: 'b', ts: new Date('2026-12-12T10:00:00Z') };

describe('isOutOfOrder', () => {
  it('is not out of order when nothing was processed before', () => {
    expect(isOutOfOrder(event, null)).toBe(false);
  });

  it('is out of order when a newer event was processed before', () => {
    const newer = { _id: 'a', ts: new Date('2026-12-12T10:05:00Z') };

    expect(isOutOfOrder(event, newer)).toBe(true);
  });

  it('is not out of order when only older events were processed before', () => {
    const older = { _id: 'z', ts: new Date('2026-12-12T09:55:00Z') };

    expect(isOutOfOrder(event, older)).toBe(false);
  });

  it('breaks a tie of ts by the id', () => {
    const sameTimeLaterId = { _id: 'c', ts: event.ts };
    const sameTimeEarlierId = { _id: 'a', ts: event.ts };

    expect(isOutOfOrder(event, sameTimeLaterId)).toBe(true);
    expect(isOutOfOrder(event, sameTimeEarlierId)).toBe(false);
  });
});
