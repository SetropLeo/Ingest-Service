---
title: Receive an event
journey: event-intake
status: in-review
owners:
  - product
  - backend
  - qa
version: 1.0.0
last_updated: 2026-12-13
---

# Receive an event

> **Current status:** `in-review` · last updated on `2026-12-13`

## Main story

**As** a system that sends patient events,
**I want** to hand over an event and get an answer at once,
**so that** I know the event is safely kept, without waiting for it to be processed, and can send it again without it being counted twice.

## Context

This is where every event enters. A sender, such as a health record system or a monitoring device, holds something that happened to a patient and has to pass it on. Handling it takes a slow external system, so the sender must not wait for that.

## User need

Send an event, learn quickly whether it was kept or why it was refused, and repeat the send safely when in doubt.

## Expected benefit

The sender is not held up by the processing, loses no event it was told was accepted, and can retry freely.

## Related stories

- [Process events in order](../../event-processing/process-events-in-order/user-story.md): what happens to an accepted event.
- [Monitor the queue](../../service-operations/monitor-queue/user-story.md): how many accepted events still wait.

## Related documents

- [README (summary/objective/scope/index)](./README.md)
- [Rules](./rules.md)
