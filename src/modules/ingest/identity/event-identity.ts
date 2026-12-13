import { createHash } from 'node:crypto';
import { CreateEventDto } from '../dto/create-event.dto.js';

const MILLISECOND_DIGITS = 3;

/**
 * Derives the id of an event from its content, so a resent event gets the same id.
 *
 * @param event - Event as received from the sender.
 * @returns SHA-256 of the content, in hexadecimal.
 */
export function eventIdentity(event: CreateEventDto): string {
  const instantInMilliseconds = Date.parse(event.ts);
  const digitsBelowMillisecond = getDigitsBelowMillisecond(event.ts);

  const identifyingContent = [
    event.patientId,
    event.type,
    instantInMilliseconds,
    digitsBelowMillisecond,
    event.data,
  ];
  const canonicalContent = JSON.stringify(identifyingContent, sortObjectKeys);

  return createHash('sha256').update(canonicalContent).digest('hex');
}

/**
 * Returns the digits of a timestamp that a `Date` would drop.
 *
 * @param ts - RFC 3339 timestamp.
 * @returns Digits after the third decimal place, without trailing zeros.
 */
function getDigitsBelowMillisecond(ts: string): string {
  const fractionMatch = /\.(\d+)/.exec(ts);
  const fractionDigits = fractionMatch?.[1] ?? '';
  const extraDigits = fractionDigits.slice(MILLISECOND_DIGITS);
  const trailingZeros = /0+$/;

  return extraDigits.replace(trailingZeros, '');
}

/**
 * `JSON.stringify` replacer that sorts object keys at any depth and keeps array order.
 *
 * @param _key - Key of the value, not used.
 * @param value - Value about to be serialised.
 * @returns The value, with its keys sorted when it is an object.
 */
function sortObjectKeys(_key: string, value: unknown): unknown {
  const isObject =
    typeof value === 'object' && value !== null && !Array.isArray(value);

  if (!isObject) {
    return value;
  }

  const content = value as Record<string, unknown>;
  const sortedKeys = Object.keys(content).sort();
  const sortedEntries = sortedKeys.map((key) => [key, content[key]]);

  return Object.fromEntries(sortedEntries);
}
