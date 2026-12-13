# Permissions — Receive an event

Matrix of who (actor/role) can perform each action of this feature.

There are no roles and no authentication: the service does not identify its callers. The columns describe who is meant to use it, not something the service enforces.

| Action | Sender | Any other caller who can reach the service |
|---|---|---|
| Send an event | Can | Can (not prevented) |
| Send the same event again | Can | Can (not prevented) |
| Read, change or delete a stored event | Cannot (no such action) | Cannot (no such action) |

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
