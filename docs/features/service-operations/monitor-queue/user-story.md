---
title: Monitor the queue
journey: service-operations
status: in-review
owners:
  - product
  - backend
  - qa
version: 1.0.0
last_updated: 2026-12-13
---

# Monitor the queue

> **Current status:** `in-review` · last updated on `2026-12-13`

## Main story

**As** a person who runs the service,
**I want** to see how many events wait, run and failed, and how long the oldest waiting one has waited,
**so that** I can tell whether the service is keeping up and whether something needs me.

## Context

Processing happens in the background, so nothing shows on its own when events pile up or fail.

## User need

One quick answer about the state of the queue, with no patient data in it.

## Expected benefit

A backlog or a blocked patient can be noticed by asking, without looking into the storage.

## Related stories

- [Retry failed events](../../event-processing/retry-failed-events/user-story.md): what to do about failed events.
- [Check service health](../check-service-health/user-story.md): whether the service is up at all.

## Related documents

- [README (summary/objective/scope/index)](./README.md)
- [Rules](./rules.md)
