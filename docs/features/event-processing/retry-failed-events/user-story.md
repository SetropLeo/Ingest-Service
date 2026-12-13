---
title: Retry failed events
journey: event-processing
status: in-review
owners:
  - product
  - backend
  - qa
version: 1.0.0
last_updated: 2026-12-13
---

# Retry failed events

> **Current status:** `in-review` · last updated on `2026-12-13`

## Main story

**As** a person who runs the service,
**I want** failed processing to be tried again on its own, and to put back by hand an event that used up its attempts,
**so that** a temporary problem needs no action, and a lasting one loses no event and does not let later events pass it.

## Context

The service calls an external system that can fail or be slow. The result of a patient depends on the sequence of its events.

## User need

Ride over short failures, stop insisting after a while, and resume a blocked patient once the cause is fixed.

## Expected benefit

Short failures heal alone. Longer ones stay visible and keep the sequence intact until a person acts.

## Related stories

- [Process events in order](../process-events-in-order/user-story.md): the processing that can fail.
- [Recover interrupted processing](../recover-interrupted-processing/user-story.md): picks up a retry that is due.
- [Monitor the queue](../../service-operations/monitor-queue/user-story.md): shows how many events failed.

## Related documents

- [README (summary/objective/scope/index)](./README.md)
- [Rules](./rules.md)
