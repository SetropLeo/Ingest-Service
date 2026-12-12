# 0002 — Use Node.js 24

> Status: Accepted · Date: 2026-12-12

## Context

The runtime version is fixed in `package.json` (`engines`), `.nvmrc`, the `Dockerfile` and the `@types/node` major version, so it has to be chosen once. Support dates come from the [Node.js release schedule](https://raw.githubusercontent.com/nodejs/Release/main/schedule.json), checked on 2026-12-12.

## Alternatives Considered

| Option | Support | For | Against |
|---|---|---|---|
| Node 24 (chosen) | Maintenance LTS since 2026-10-20, end of life 2028-04-30 | Supported longer than 22 and more mature than 26. Matches `@types/node` 24 | In Maintenance, so it only gets fixes. It has about one year less support than 26 |
| Node 22 | Maintenance LTS since 2025-10-21, end of life 2027-04-30 | Oldest and most settled | Support ends in under five months. Would have to be replaced soon |
| Node 26 | Active LTS since 2026-10-28, end of life 2029-04-30 | Longest support | Newest, so least mature in the ecosystem. The project's types are for 24 |

## Decision

Use Node.js 24. The application was built and started on both 24 and 26.

## Consequences

- `engines.node` is `>=24`, `.nvmrc` is `24`, the Docker images are `node:24-alpine`, and `@types/node` is on major 24.
- Moving to 26 is a later, deliberate change, to be made before 2028-04-30. The same files change.
- `engines.node` is a lower bound, so it does not stop someone from running a newer major.

## Open Items

- Date to move to Node 26: before 2028-04-30, or earlier once 26 has matured in the ecosystem. No date is fixed.
