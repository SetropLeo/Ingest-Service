# Permissions — Process events in order

Matrix of who (actor/role) can perform each action of this feature.

Processing is automatic. No action of the service lets a caller start, stop or reorder it.

| Action | The service | Sender | Person running the service |
|---|---|---|---|
| Choose and start the next event | Can | Cannot | Cannot |
| Change the order or priority of events | Cannot (fixed by the rules) | Cannot | Cannot |
| Record the answer and the late mark | Can | Cannot | Cannot |

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
