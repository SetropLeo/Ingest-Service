# Business rules — Monitor the queue

| ID | Rule |
|---|---|
| MONITOR-R01 | The answer has four values: waiting, being processed, failed, and the age of the oldest waiting event. |
| MONITOR-R02 | "Being processed" includes events waiting for their next attempt and abandoned events not yet taken over. |
| MONITOR-R03 | The age counts from the moment the event first arrived, is in whole seconds, never negative, and empty (null) when nothing is waiting. |
| MONITOR-R04 | A growing age can mean the service is not keeping up, or that a failed event is holding a patient whose later events keep waiting. |
| MONITOR-R05 | Processed events are not counted. |
| MONITOR-R06 | There is no navigation from a count to the individual events (decision: out of scope). |
| MONITOR-R07 | The answer carries no patient data. |
| MONITOR-R08 | The four values are read side by side, not as one snapshot, so they can differ slightly from each other while events move. |

## Messages

| Situation | Message |
|---|---|
| State returned | `200`, for example `{"pending":12,"processing":3,"failed":1,"oldestPendingAgeSeconds":4}` |
| Storage unavailable | `500`, the standard internal server error answer |

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md)
