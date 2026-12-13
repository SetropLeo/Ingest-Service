# 0007 — Refuse invalid input instead of silently changing it

> Status: Accepted · Date: 2026-12-13

## Context

The data is clinical and the sender cannot see what the service did with an event after it answered `202`. If the service ignored, fixed or dropped part of an input, the stored event would differ from the sent one with no sign of it. The rules are in `src/app.setup.ts` and `src/modules/ingest/dto/create-event.dto.ts`; the fields are in the [README](../../README.md#events).

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Answer `400` for anything not in the contract; store `data` as sent (chosen) | The sender learns at once. What is stored is what was sent | A sender that adds a field is refused until the contract changes |
| Ignore unknown fields (`whitelist` alone) | Tolerant of senders that add fields | Information is dropped with a `202` and no warning |
| Accept a `ts` without a time zone | Accepts more senders | The time is read in the server's zone, which can change the order of events |
| Fix input (trim strings, convert `ts` to the server's zone, drop empty objects) | Fewer refusals | The stored event no longer matches the sent one |

## Decision

- Unknown fields get `400`: `ValidationPipe` with `whitelist` and `forbidNonWhitelisted`.
- `ts` must exist and have date, time and zone. This takes two validators, because neither is enough alone: `IsRFC3339` requires time and zone but accepts 30 February, and `IsISO8601` in strict mode refuses dates that do not exist but accepts a value with no zone.
- `data` is stored as sent, including `{}` and keys with `$` or `.`. The schema sets `minimize: false` because Mongoose drops empty objects by default.

## Consequences

Two exceptions, where what is stored is not exactly what was sent:

- NestJS removes the keys `__proto__` and `constructor` from `data`, and there is no option to turn this off. Accepted: such keys are unlikely in clinical data, and refusing them would need custom code.
- `ts` is kept in milliseconds, so finer precision is truncated. This matters when two events of one patient differ by less than a millisecond.

A sender that adds a field is refused until the contract changes.

## Open Items

- Whether `__proto__` and `constructor` in `data` should be refused with `400` instead of removed. It needs a custom validator, so it is not done.
