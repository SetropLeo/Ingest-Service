# Ingest Service Documentation

The Ingest Service is the entry point for patient events that external systems, such as health record systems and monitoring devices, send over HTTP: it accepts them, processes each one and stores the result in MongoDB so that the rest of a platform can rely on it. The data is clinical, so an event must not be silently lost or counted twice.

How to run it is in the [project README](../README.md).

## 1. Where to go

| Question | Document |
|---|---|
| What does it do, under which rules? | [features/](features/README.md) |
| How is it built inside (one area, the backend)? | [architecture/c4/backend/architecture.md](architecture/c4/backend/architecture.md) |
| How do I write code in it? | [practice guide](architecture/c4/backend/practice/README.md) |
| Why was it decided this way? | [decisions/](decisions/README.md) |
| How is documentation written? | [standards/documentation.md](standards/documentation.md) |

## 2. Milestones

| Date | Milestone |
|---|---|
| 2026-12-12 | Events accepted and stored with a durable write |
| 2026-12-13 | Deduplication, ordered background processing, crash recovery, retries and a demonstration under load |

It runs locally in Docker next to a MongoDB container, and the external system it calls is simulated. What is not solved: [backend architecture §9](architecture/c4/backend/architecture.md#9-open-items).
