# 0006 — Put the version in the URL, declared by each controller

> Status: Accepted · Date: 2026-12-13

## Context

Callers are external systems that the service does not control, so an incompatible change to a route cannot be forced on them. The assignment contract fixes the event route as `POST /events`, with no version. The project also wants a version in every address.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| URI versioning, each controller declares its version, no default (chosen) | The version is visible in the address and in the code of each controller. A route with no declared version returns `404`, so a missing version is noticed | The version is part of the URL, so a new version means a new address for callers |
| Header or media-type versioning | The address does not change | Not visible in a URL or a log line. Harder to try with `curl` |
| No version | Simplest | No way to change a route without breaking callers |
| A default version | Controllers need no declaration | A controller added without a version is silently served as the default |
| Events on only one address | One address to document | Either the contract route `/events` is broken, or the convention of a version in every URL is |

## Decision

Nest URI versioning is enabled, and each controller declares its version. There is no default version. The events controller is served on `/events` (version-neutral, required by the assignment contract) and on `/v1/events`. The health controller is served on `/v1/...` only. The setup is in `src/app.setup.ts`, called by `main.ts` and by the tests, so the tests exercise the real routes.

## Consequences

- `/healthz` without a version returns `404`.
- Two addresses serve one operation, and callers may use either. If version `2` of events appears, `/events` has to be assigned to one version on purpose.
- Changing a version changes the address for callers.

## Open Items

- When a second version of events is needed: does `/events` keep following version `1`, or is it retired? Not decided, because there is no second version.
