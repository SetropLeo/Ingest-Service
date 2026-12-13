# Permissions — Monitor the queue

Matrix of who (actor/role) can perform each action of this feature.

There are no roles and no authentication: the service does not identify its callers, so anyone who can reach it can do what the person running it can do.

| Action | Person running the service | Any other caller who can reach the service |
|---|---|---|
| See the state of the queue | Can | Can (not prevented) |
| See the events behind a count | Cannot (no such action) | Cannot (no such action) |

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
