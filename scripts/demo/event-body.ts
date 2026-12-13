/** An event as a sender knows it. */
export interface DemoEvent {
  patientId: string;
  type: string;
  data: Record<string, unknown>;
  /** The instant of the event, in milliseconds since 1970. */
  tsInMilliseconds: number;
}

/** How the same event is written. Every way means the same event. */
export type Notation = 'usual' | 'other-key-order';

const OTHER_TIME_ZONE_HOURS = 3;
const HOUR_IN_MILLISECONDS = 3_600_000;

/**
 * Writes the event as the JSON a sender posts.
 *
 * @param event - Event to write.
 * @param notation - `other-key-order` reverses the keys at every depth and
 * writes `ts` with another time zone. The service must see the same event.
 */
export function writeBody(event: DemoEvent, notation: Notation): string {
  const isUsual = notation === 'usual';
  const body = {
    patientId: event.patientId,
    type: event.type,
    data: event.data,
    ts: isUsual
      ? new Date(event.tsInMilliseconds).toISOString()
      : writeInOtherTimeZone(event.tsInMilliseconds),
  };

  return JSON.stringify(isUsual ? body : reverseKeys(body));
}

function writeInOtherTimeZone(instantInMilliseconds: number): string {
  const shifted =
    instantInMilliseconds + OTHER_TIME_ZONE_HOURS * HOUR_IN_MILLISECONDS;
  const shiftedText = new Date(shifted).toISOString().replace('Z', '');

  return `${shiftedText}+0${OTHER_TIME_ZONE_HOURS}:00`;
}

function reverseKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(reverseKeys);
  }

  if (typeof value !== 'object' || value === null) {
    return value;
  }

  const entries = Object.entries(value).reverse();
  const reversedEntries = entries.map(([key, inner]) => [
    key,
    reverseKeys(inner),
  ]);

  return Object.fromEntries(reversedEntries);
}
