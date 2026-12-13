import { EventPosition } from '../storage/event-results.js';

/**
 * Tells whether an event comes after another one in the order of its patient,
 * which is `ts` and, when `ts` is the same, `_id`.
 */
function comesAfter(event: EventPosition, other: EventPosition): boolean {
  const eventTime = event.ts.getTime();
  const otherTime = other.ts.getTime();

  if (eventTime !== otherTime) {
    return eventTime > otherTime;
  }

  return event._id > other._id;
}

/**
 * Tells whether an event is being processed after a newer one of the same patient.
 *
 * @param event - Event being processed.
 * @param latestProcessed - Processed event of the same patient that comes last
 * in the order, or `null` when there is none.
 */
export function isOutOfOrder(
  event: EventPosition,
  latestProcessed: EventPosition | null,
): boolean {
  if (latestProcessed === null) {
    return false;
  }

  return comesAfter(latestProcessed, event);
}
