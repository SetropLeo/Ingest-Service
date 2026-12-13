# 0005 — Separate liveness from readiness in the health routes

> Status: Accepted · Date: 2026-12-13

## Context

The service needs a way to tell whether it is running and whether it can do its work. The two questions have different answers when MongoDB is down: the process is fine, but it cannot store events. Restarting the API does not bring the database back, and it would interrupt requests of instances that are healthy. The Compose health check of the `api` service needs a route to call ([backend architecture §8](../architecture/c4/backend/architecture.md#8-deploy-and-environments)).

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Two routes: `GET /v1/livez` checks nothing, `GET /v1/healthz` pings MongoDB with a 2 s limit (chosen) | Each route answers one question. A database outage does not make the process look dead | Nothing calls `livez` until there is an orchestrator. One more route to keep |
| One route for both | Simplest | If it checks the database, an outage looks like a dead process. If it does not, it cannot tell that the service cannot work |
| No health route | Nothing to build | Compose and any orchestrator cannot tell when the API is ready |
| Liveness that also checks the database | One check to understand | An orchestrator that restarts on a failed liveness check would restart healthy APIs for a database problem |

## Decision

`GET /v1/livez` answers `200` while the process runs and checks no dependency. `GET /v1/healthz` pings MongoDB with a 2 s limit and answers `200` or `503`. The Compose health check calls `healthz`.

## Consequences

- Nothing calls `livez` today. It is there for an orchestrator.
- Compose runs the `healthz` check every 30 s with 3 retries, so after startup the container can take about 90 s to be marked `unhealthy`, while the route itself answers `503` at once. Compose does not restart an unhealthy container.
- The ping uses `@nestjs/terminus`, a dependency used by this one route. The body lists the MongoDB check and never includes the connection string.
- Observed by hand on the Compose stack, not by the tests: `503` at once with MongoDB stopped, after the 2 s limit with MongoDB frozen, and `200` again within about 10 s of its return. The tests cover the routes with the ping mocked.

## Open Items

- When an orchestrator is chosen: which route it calls for restart decisions, and with what interval. Not decided, because none exists yet.
