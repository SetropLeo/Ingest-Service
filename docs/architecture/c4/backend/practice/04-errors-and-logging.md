# Errors and Logging

## In a request

| Case | How |
|---|---|
| Invalid input | Decorators on the DTO; the global `ValidationPipe` answers `400`. Do not validate again in the service |
| Storage failed while accepting an event | The service catches, logs and throws `ServiceUnavailableException` with a fixed message |
| A business outcome (unknown event, not failed) | Storage returns a value; the service turns it into `NotFoundException` or `ConflictException` |

## In the background

The worker has nobody to answer, so no background path may reject:

- `EventProcessor.process` catches everything and hands it to `FailureHandler`, which catches its own failed writes.
- The loop of `EventWorker` catches a failed take, logs it and waits before the next one.

## What goes in a log

Clinical data never does ([ADR 0008](../../../../decisions/0008-keep-clinical-data-out-of-logs-and-errors.md)). Use a Nest `Logger` per class, and describe an error with `describeError`, never with its message:

```ts
this.logger.error(`Failed to store event: ${describeError(error)}`);
```

The event `id` may be logged by the background processing ([ADR 0019](../../../../decisions/0019-log-the-event-id-in-background-processing.md)); `patientId` and `data` may not. Only `getErrorName(error)` is stored in the database. The price is harder debugging: a log says which kind of failure, not why.

## Do not copy

The operations routes have no error handling: a database failure there becomes Nest's default `500`, and Nest's handler logs the whole error, message included. New routes should follow the event route: catch, log with `describeError`, answer with a fixed message. Tracked in [architecture.md §9](../architecture.md#9-open-items).
