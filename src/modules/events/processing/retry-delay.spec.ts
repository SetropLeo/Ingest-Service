import { describe, expect, it } from 'vitest';
import { retryDelayInMilliseconds } from './retry-delay.js';

describe('retryDelayInMilliseconds', () => {
  it('starts at the first delay and doubles at each attempt', () => {
    const delays = [1, 2, 3, 4, 5, 6].map((attempts) =>
      retryDelayInMilliseconds(attempts, 5000),
    );

    expect(delays).toEqual([5000, 10000, 20000, 40000, 80000, 160000]);
  });

  it('never waits more than 5 minutes', () => {
    expect(retryDelayInMilliseconds(7, 5000)).toBe(300000);
    expect(retryDelayInMilliseconds(500, 5000)).toBe(300000);
  });

  it('adds up to about 20 minutes over the 9 waits of 10 attempts', () => {
    const waits = Array.from({ length: 9 }, (_, index) =>
      retryDelayInMilliseconds(index + 1, 5000),
    );
    const totalInMinutes = waits.reduce((sum, wait) => sum + wait, 0) / 60000;

    expect(totalInMinutes).toBeCloseTo(20.25);
  });
});
