# 0003 — Run MongoDB as a standalone instance, without a replica set

> Status: Accepted · Date: 2026-12-12

## Context

The service persists events in MongoDB. This ADR records the deployment shape the design is built for. The Compose file runs one `mongo` service (image `mongo:8.0`, data in a named volume) with no replica-set option.

The planned design relies on atomic operations on a single document. MongoDB makes [writes atomic at the single-document level](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/), so this needs no multi-document transaction.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Standalone instance (chosen) | One container, simple to run locally | No multi-document transactions, no change streams, no failover |
| Single-node replica set | Enables transactions and change streams at little extra cost in containers | More setup to initialise, and still no failover with one node. Offers features the design does not plan to use |
| Multi-node replica set | Failover and full feature set | More containers, and more than local execution needs |

## Decision

Run MongoDB as a standalone instance. Design operations so that each one touches a single document.

## Consequences

- Transactions are [supported on replica sets and sharded clusters](https://www.mongodb.com/docs/manual/core/transactions/), and so are [change streams](https://www.mongodb.com/docs/manual/changeStreams/). Neither is available here. A design that needs either has to revisit this decision.
- No failover: if the instance stops, ingestion stops until it returns.
- Write concern `majority` adds no replication on one node, only the wait for the journal. On a standalone, a majority write is acknowledged after the on-disk journal write when journaling is on ([write concern reference](https://www.mongodb.com/docs/manual/reference/write-concern/)), so durability depends on the journal. The application sets `w: majority` and `journal: true` explicitly ([ADR 0004](0004-acknowledge-events-after-durable-write.md)).
- Implemented as the Compose service `mongo`, with a named volume and a health check ([backend architecture §8](../architecture/c4/backend/architecture.md#8-deploy-and-environments)). Today each event is one single-document insert.

## Open Items

- Review this decision when ingestion is designed. If any operation turns out to need several documents to change together, or if the queue needs change streams, switch to a replica set.
- Whether the Compose volume and the MongoDB journal settings give the durability the service needs on a real host. Only a `SIGKILL` of the container was tested ([ADR 0004](0004-acknowledge-events-after-durable-write.md)), not a power loss or a host crash.
