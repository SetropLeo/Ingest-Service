---
title: Process events in order
journey: event-processing
status: in-review
owners:
  - product
  - backend
  - qa
version: 1.0.0
last_updated: 2026-12-13
---

# Process events in order

> **Current status:** `in-review` · last updated on `2026-12-13`

## Main story

**As** a system that sends patient events,
**I want** each accepted event handled by the external system, with the events of one patient applied in the order they happened,
**so that** the result for a patient is not distorted by the order in which the events arrived.

## Context

The event was accepted and is waiting. The external system that handles it is slow (simulated here, five seconds per event) and takes one event per call. Events can arrive out of order.

## User need

Have every event processed, without two events of one patient running at once, and know afterwards when an event was applied too late.

## Expected benefit

Events of a patient are applied in sequence, many patients advance in parallel, and a late arrival is marked instead of passing unnoticed.

## Related stories

- [Receive an event](../../event-intake/receive-event/user-story.md): how the event gets in.
- [Recover interrupted processing](../recover-interrupted-processing/user-story.md): when the processing is cut off.
- [Retry failed events](../retry-failed-events/user-story.md): when the external system fails.

## Related documents

- [README (summary/objective/scope/index)](./README.md)
- [Rules](./rules.md)
