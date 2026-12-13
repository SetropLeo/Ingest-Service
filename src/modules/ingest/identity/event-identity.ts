import { createHash } from 'node:crypto';
import { CreateEventDto } from '../dto/create-event.dto.js';

// Same content, same id; retries of an event are recognised by it. See ADR 0010.
export function eventIdentity(event: CreateEventDto): string {
  const { patientId, type, ts, data } = event;
  const content = JSON.stringify(
    [patientId, type, ...instant(ts), data],
    sortKeys,
  );
  return createHash('sha256').update(content).digest('hex');
}

// The instant in milliseconds, plus the digits below the millisecond that a Date drops.
function instant(ts: string): [number, string] {
  const fraction = /\.(\d+)/.exec(ts)?.[1] ?? '';
  const belowMillisecond = fraction.padEnd(3, '0').slice(3).replace(/0+$/, '');
  return [Date.parse(ts), belowMillisecond];
}

// Key order does not change the meaning of an object; array order does.
function sortKeys(_key: string, value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}
