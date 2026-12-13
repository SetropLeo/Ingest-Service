---
title: Recover interrupted processing
journey: event-processing
status: in-review
owners:
  - product
  - backend
  - qa
version: 1.0.0
last_updated: 2026-12-13
---

# Recover interrupted processing

> **Current status:** `in-review` · last updated on `2026-12-13`

## Main story

**As** a person who runs the service,
**I want** events whose processing was cut off to be picked up again without anyone acting,
**so that** stopping, crashing or restarting the service loses no event and does not break the order of a patient.

## Context

Events are processed in the background. The service can be stopped or killed at any moment, including in the middle of a call to the external system.

## User need

Know that an interrupted event will be finished, only once on record, and in its place in the sequence of the patient.

## Expected benefit

No manual repair after a crash or a restart.

## Related stories

- [Process events in order](../process-events-in-order/user-story.md): the processing that can be interrupted.
- [Retry failed events](../retry-failed-events/user-story.md): a waiting retry is picked up the same way, and takes count as attempts.

## Related documents

- [README (summary/objective/scope/index)](./README.md)
- [Rules](./rules.md)
