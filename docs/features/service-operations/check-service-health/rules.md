# Business rules — Check service health

| ID | Rule |
|---|---|
| HEALTH-R01 | Liveness answers positively whenever the process is running and checks no dependency. |
| HEALTH-R02 | Readiness is positive only when the storage answers within 2 seconds. |
| HEALTH-R03 | Readiness does not cover the external system or the processing of events. |
| HEALTH-R04 | The local environment asks readiness every 30 seconds after startup and marks the service unhealthy after 3 failures in a row, which can take about 90 seconds. It does not restart it for that. |

## Messages

| Situation | Message |
|---|---|
| Alive | `200`, `{"status":"ok"}` |
| Ready | `200`, with `"status":"ok"` and the storage reported as up |
| Not ready | `503`, with `"status":"error"` and the storage reported as down |

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md)
