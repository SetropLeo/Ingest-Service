# Persistence

The document, the indexes and the connection settings are in [architecture.md §4](../architecture.md#4-persistence-and-data). All of this code is in `src/modules/events/storage/`.

## One class per concern

Each class injects the same model and holds the queries of one concern (`EventQueue`, `EventRecovery`, `EventResults`, `EventFailures`, `EventRequeue`, `EventStatistics`, `EventsRepository`). Services and processors call them and never see a model. The cost is several small providers to register in `events.module.ts`.

## Change state with one guarded update

Put the expected current state in the filter and check what matched. Never read, decide and then write.

```ts
const stillLeased = { _id: eventId, status: 'processing', leaseToken } as const;
const result = await this.model.updateOne(stillLeased, markAsProcessed);

return result.matchedCount === 1;
```

- A write by a worker always filters by `leaseToken`, so a worker that lost its lease changes nothing.
- A method returns a value that says what happened (`boolean`, `null`, `'requeued' | 'not-failed' | 'not-found'`) and throws only when MongoDB does not answer or confirm.
- Each operation touches one document: there are no transactions ([ADR 0003](../../../../decisions/0003-mongodb-standalone-without-replica-set.md)).

## A duplicate key is an answer

A unique index is the guarantee. Catch error 11000 with `isDuplicateKeyError`, rethrow everything else. It means "already stored" in `EventsRepository.store` and "patient busy" in `EventQueue.take`.

## Indexes and queries

- Declare the index in `event.schema.ts`, with a name and a comment saying what it serves. Export the name when a query uses it as a `hint`.
- Indexes are created in `onModuleInit` and awaited. Changing the options of an index needs a new name, or the application does not start on an existing database. The old index is not dropped.
- Every operation is cut at 1 s. A query must be answered by an index: add a `hint` where MongoDB does not choose it, with a comment.
- Read with `select` and `lean` when only values are needed.
- A new index is asserted in `e2e/event-processing.e2e-spec.ts`.
