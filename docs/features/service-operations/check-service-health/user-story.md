---
title: Check service health
journey: service-operations
status: in-review
owners:
  - product
  - backend
  - qa
version: 1.0.0
last_updated: 2026-12-13
---

# Check service health

> **Current status:** `in-review` · last updated on `2026-12-13`

## Main story

**As** a person who runs the service,
**I want** to ask separately whether the service is running and whether it can reach its storage,
**so that** I know whether to restart it or to fix what it depends on.

## Context

The service depends on its storage to accept and process events. A service can be running and still unable to keep anything.

## User need

Two plain answers: "alive" and "ready".

## Expected benefit

A storage problem is not mistaken for a dead service, and the local environment can wait until the service is ready.

## Related stories

- [Monitor the queue](../monitor-queue/user-story.md): whether it is keeping up.
- [Receive an event](../../event-intake/receive-event/user-story.md): what fails when the storage is not reachable.

## Related documents

- [README (summary/objective/scope/index)](./README.md)
- [Rules](./rules.md)
