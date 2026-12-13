# Business rules — Retry failed events

| ID | Rule |
|---|---|
| RETRY-R01 | A failed call, a timeout and a result that cannot be recorded are all failed attempts. |
| RETRY-R02 | The wait after the first failure is 5 seconds by default and doubles after each one, up to 5 minutes. |
| RETRY-R03 | The maximum is 10 attempts by default, about 20 minutes with the default waits. |
| RETRY-R04 | While it waits for a retry the event counts as being processed and holds its patient. |
| RETRY-R05 | A failed event holds its patient until it is put back. Later events are never processed without it. |
| RETRY-R06 | Only the name of the error is kept, never its message. |
| RETRY-R07 | Only a failed event can be put back. It returns to waiting with its attempts at zero and its error cleared; its original arrival moment is kept. |
| RETRY-R08 | Two requests to put back the same event do it once; the second is refused. |
| RETRY-R09 | The count of failed events shown in the queue state does not lead to the individual events: identifiers come from the logs only. |

## Messages

| Situation | Message |
|---|---|
| Attempt failed | Log: `Failed to process event <identifier>: <error name> (code: <code>)` |
| Last attempt failed | Log: `Event <identifier> failed permanently after <number> attempts` |
| The failure could not be recorded | Log: `Failed to record the failure of event <identifier>: <error name> (code: <code>)` |
| Manual retry accepted | Answer `202` with `{"id":"<identifier>"}` |
| Unknown event | `404`, `Event not found` |
| Event not failed | `409`, `Only a failed event can be retried` |
| Storage unavailable | `500`, the standard internal server error answer |

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md)
