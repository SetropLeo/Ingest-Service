# 0004 — Refuse invalid input instead of changing it

> Status: Accepted · Date: 2026-12-13

## Context

The sender cannot see what the service did with an event after `202`. If the service ignored, fixed or dropped part of an input, the stored clinical data would differ from the sent one with no sign of it.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| `400` for anything outside the contract; store `data` as sent (chosen) | The sender learns at once, and what is stored is what was sent | A sender that adds a field is refused until the contract changes |
| Ignore unknown fields | Tolerant of senders | Information is dropped behind a `202` |
| Accept a `ts` without a time zone | Accepts more senders | The server's zone would decide the time, and so the order |
| Fix the input (trim, convert, drop empty objects) | Fewer refusals | The stored event no longer matches the sent one |

## Decision

- Unknown fields get `400` (`ValidationPipe` with `whitelist` and `forbidNonWhitelisted`).
- `ts` needs date, time and zone, and the date must exist. It takes two validators: `IsRFC3339` requires the zone but accepts 30 February, and strict `IsISO8601` refuses that date but accepts a value without a zone.
- `data` is stored as sent, including `{}` and keys with `$` or `.`. The schema sets `minimize: false`, because Mongoose drops empty objects by default.

## Consequences

What is stored differs from what was sent in three cases:

| Change | Why it is accepted |
|---|---|
| NestJS removes the keys `__proto__` and `constructor` from `data` | It cannot be turned off; refusing them needs custom code, and they are unlikely in clinical data |
| `ts` is stored in milliseconds | It is the precision of a MongoDB date. The identity still uses the finer digits ([ADR 0006](0006-identify-an-event-by-its-content.md)) |
| Numbers beyond JavaScript's safe precision are rounded when the body is parsed (`12345678901234567890` becomes `12345678901234567000`) | It happens before the service sees the value |

Fields and responses: [README](../../README.md#events).
