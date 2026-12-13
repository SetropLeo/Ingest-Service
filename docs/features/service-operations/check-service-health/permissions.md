# Permissions — Check service health

Matrix of who (actor/role) can perform each action of this feature.

There are no roles and no authentication: the service does not identify its callers, so anyone who can reach it can do what the person running it can do.

| Action | Person running the service | Local environment | Any other caller who can reach the service |
|---|---|---|---|
| Ask whether the service is alive | Can | Can | Can (not prevented) |
| Ask whether the service is ready | Can | Can | Can (not prevented) |

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
