# Features

What the service does, one file per feature. How it is built is in the [backend architecture](../architecture/c4/backend/architecture.md).

| Journey | Feature | What it gives |
|---|---|---|
| Event intake | [Receive an event](receive-event.md) | A sender hands over an event and gets an immediate answer |
| Event processing | [Process events in order](process-events-in-order.md) | Each accepted event is processed, in order for its patient |
| Event processing | [Recover interrupted processing](recover-interrupted-processing.md) | Events cut off by a stop or a crash are finished |
| Event processing | [Retry failed events](retry-failed-events.md) | Failures are retried, and a lasting one loses no event |
| Service operations | [Check service health](check-service-health.md) | Tells whether the service can reach its storage |

All five are implemented and run on a local machine only, with a simulated external system.

```mermaid
flowchart TD
    subgraph Intake["Event intake"]
        Receive["Receive an event"]
    end
    subgraph Processing["Event processing"]
        Order["Process events in order"]
        Recover["Recover interrupted processing"]
        Retry["Retry failed events"]
    end
    subgraph Operations["Service operations"]
        Health["Check service health"]
    end
    Receive -->|"accepted events wait to be processed"| Order
    Order -->|"processing cut off"| Recover
    Order -->|"attempt failed"| Retry
    Recover -->|"takes a due retry"| Retry
    Health -.->|"tests the storage that intake needs"| Receive
```

## For every feature

| Topic | How it is |
|---|---|
| Who can do what | There are no roles and no authentication: anyone who can reach the service can call its routes. No route reads, changes, deletes or discards a stored event |
| Analytics and monitoring | No analytics events, metrics or alerts exist. Logged: a failed storing, take, attempt or recording, a refused late result or failure, a given-up event and events left running at a stop. Accepted, refused and processed events are not logged, nor is a manual retry. Patient data is never logged |

## IDs

`<PREFIX>-Rxx` rules, `<PREFIX>-Sxx` scenarios, `FA-xx` alternative and `FE-xx` error flows. They are stable: a removed ID is not reused.

## Open Items

- What has to exist before these features count as released? There is no environment beyond local execution and no release process.
