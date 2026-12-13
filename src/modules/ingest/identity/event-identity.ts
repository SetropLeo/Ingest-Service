import { createHash } from 'node:crypto';
import { CreateEventDto } from '../dto/create-event.dto.js';

const MILLISECOND_DIGITS = 3;

// Same content, same id: this is how a resent event is recognised. See ADR 0010.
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

// A Date drops these digits, and without them two distinct events could look the same.
function getDigitsBelowMillisecond(ts: string): string {
  const fractionMatch = /\.(\d+)/.exec(ts);
  const fractionDigits = fractionMatch?.[1] ?? '';
  const extraDigits = fractionDigits.slice(MILLISECOND_DIGITS);
  const trailingZeros = /0+$/;

  return extraDigits.replace(trailingZeros, '');
}

// JSON.stringify calls this for every value. Key order has no meaning; array order does.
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
