# Check service health

**As** a person who runs the service, **I want** to ask whether it can reach its storage, **so that** I know whether it can accept and keep events.

## Scope

| It does | It does not |
|---|---|
| Offer one readiness check that tests the storage | Check the external system or that events are being processed |
| Let the local environment wait until the service is ready | Alert anyone, restart an unready service or authenticate who asks |

## Rules

| ID | Rule |
|---|---|
| HEALTH-R02 | Readiness is positive only when the storage answers within 2 seconds |
| HEALTH-R03 | Readiness does not cover the external system or the processing of events |
| HEALTH-R04 | The local environment asks readiness every 30 seconds after startup and marks the service unhealthy after 3 failures in a row, which can take about 90 seconds. It does not restart it for that |

| Situation | Answer |
|---|---|
| Ready | `200`, with `"status":"ok"` and the storage reported as up |
| Not ready | `503`, with `"status":"error"` and the storage reported as down |

## Flow

```mermaid
flowchart TD
    A(("Caller asks")) --> B{"Service running?"}
    B -->|"No or still starting"| C["No answer"]
    B -->|"Yes"| D{"Storage answers within 2 seconds?"}
    D -->|"Yes"| E["Reports ready"]
    D -->|"No"| F["Reports not ready"]
```

- **FE-01, storage unavailable:** reported as not ready.
- **FE-02, service not running:** no answer. A service that cannot reach the storage at startup does not answer, and stops with an error after about half a minute.

## Scenarios

| ID | Given and when | Then |
|---|---|---|
| HEALTH-S01 | The service runs, the storage answers and the caller asks | Ready |
| HEALTH-S03 (FE-01) | The service runs, the storage is down and the caller asks | Not ready |
| HEALTH-S04 (FE-02) | The service is stopped or still starting and the caller asks | No answer |

## Limits

- "Ready" does not mean events are being processed.
- An unhealthy state is noticed only by someone looking.
- The check is open to anyone who can reach the service.
