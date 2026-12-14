# 0002 — Run MongoDB as a standalone instance, without a replica set

> Status: Accepted · Date: 2026-12-12

## Context

The service stores events in MongoDB and runs locally only. MongoDB makes [writes atomic at the level of one document](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/), so a design that changes one document at a time needs no transaction.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Standalone instance (chosen) | One container, simple to run | No multi-document transactions, no change streams, no failover |
| Single-node replica set | Transactions and change streams for little extra | More setup, still no failover, and the design uses neither feature |
| Multi-node replica set | Failover and the full feature set | More containers than local execution needs |

## Decision

One standalone MongoDB. Every operation touches a single document.

## Consequences

- [Transactions](https://www.mongodb.com/docs/manual/core/transactions/) and [change streams](https://www.mongodb.com/docs/manual/changeStreams/) are not available. A design that needs either has to revisit this decision.
- No failover: while the instance is down, no event can be accepted or processed.
- Write concern `majority` adds no replication on one node, only the wait for the on-disk journal ([write concern](https://www.mongodb.com/docs/manual/reference/write-concern/)). Durability therefore rests on the journal and on the volume that holds the data.
- Power loss and a host crash were not tested.
