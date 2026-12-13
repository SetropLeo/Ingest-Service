# Permissions — Recover interrupted processing

Matrix of who (actor/role) can perform each action of this feature.

Recovery is automatic. No action of the service lets a caller trigger it.

| Action | The service | Sender | Person running the service |
|---|---|---|---|
| Take over an abandoned event | Can (automatic) | Cannot | Cannot (no manual action) |
| Stop and start the service | Cannot | Cannot | Can (through the local environment) |
| Record a result for an event | Only the current owner | Cannot | Cannot |

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
