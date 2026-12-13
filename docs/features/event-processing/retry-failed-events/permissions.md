# Permissions — Retry failed events

Matrix of who (actor/role) can perform each action of this feature.

There are no roles and no authentication: the service does not identify its callers, so anyone who can reach it can do what the person running it can do.

| Action | The service | Person running the service | Any other caller who can reach the service |
|---|---|---|---|
| Retry automatically | Can | Cannot (no manual speed-up) | Cannot |
| Put a failed event back | Cannot | Can | Can (not prevented) |
| Discard or skip a failed event | Cannot | Cannot (no such action) | Cannot (no such action) |

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
