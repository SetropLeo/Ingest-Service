/** A source of numbers that repeats itself for the same seed. */
export interface Random {
  /** A number from 0 up to, not including, 1. */
  next(): number;
  /** A whole number from `minimum` up to, not including, `maximum`. */
  integer(minimum: number, maximum: number): number;
  /** `true` with the given probability, from 0 to 1. */
  chance(probability: number): boolean;
  /** A new array with the same items in a random order. */
  shuffle<T>(items: T[]): T[];
}

/**
 * Creates a seeded generator (mulberry32), so a run can be repeated.
 *
 * @param seed - Same seed, same sequence.
 */
export function createRandom(seed: number): Random {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const integer = (minimum: number, maximum: number): number =>
    minimum + Math.floor(next() * (maximum - minimum));
  const chance = (probability: number): boolean => next() < probability;
  const shuffle = <T>(items: T[]): T[] => {
    const shuffled = [...items];
    for (let index = shuffled.length - 1; index > 0; index--) {
      const other = integer(0, index + 1);
      [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
    }
    return shuffled;
  };

  return { next, integer, chance, shuffle };
}
