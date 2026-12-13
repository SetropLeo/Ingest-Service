# Ingest Service

A NestJS and MongoDB service that accepts patient events over HTTP, processes each one in the background and stores the result. Processing calls a slow external system, simulated here with a real 5 second delay per event. The data is clinical: an event must not be lost or counted twice, the events of one patient must be applied in order, and a sender must get its answer at once.

The design is in [docs/](docs/README.md). This file is the short version: how to run it, how it answers each operating condition, which decisions have a price, and which problems are still open.

## Run it

Needs Docker with Compose. Without Docker, Node.js 24 and npm.

```bash
docker compose up --build --wait
curl -i -X POST http://localhost:3000/events -H 'Content-Type: application/json' \
  -d '{"patientId":"p1","type":"heart-rate","data":{"bpm":72},"ts":"2026-12-12T10:00:00Z"}'
```

Stop it with `docker compose down`. Add `-v` to delete the data too, which is also how to clear data left by an older local run.

To run the API on your machine, start only MongoDB and then the API:

```bash
docker compose up -d mongo
cp .env.example .env && npm ci && npm run start:dev
```

## See it hold up

```bash
npm ci
npm run demo
```

It needs Docker and Node.js 24, takes about 3 minutes plus the first image build, and uses its own Compose project (`ingest-demo`, ports 3101, 3102 and 27117), so it does not touch the environment above. It starts MongoDB and two instances of the API with the real 5 second delay, and then:

1. sends 1,000 unique events per minute for 2 minutes, from 200 patients, in small bursts per patient;
2. repeats about 10% of them: at the same moment, later, or written another way (other key order, other time zone);
3. sends events of a patient out of order, and 10 of them very late;
4. kills one instance with `SIGKILL` while it runs events, and starts it again 10 seconds later. The sender spreads requests over both instances and resends what got no `202`;
5. waits for the queue to empty and compares the database with what the sender knows. Any failed check makes the command exit with code 1.

It removes everything it started, also on failure and on Ctrl+C. The events come from a seed, so a run can be repeated. Output of a run:

```text
Checks
  Check                                       Expected      Observed  Result
  Sends the sender gave up on                 0             0     PASS
  Events answered with different ids          0             0     PASS
  Events stored, one document each            2000          2000  PASS
  Events processed                            2000          2000  PASS
  Events failed                               0             0     PASS
  Duplicates absorbed                         at least 236  236   PASS
  Two events of one patient at the same time  0             0     PASS
  Out of order without the flag               0             0     PASS
  Flagged out of order without reason         0             0     PASS
  Very late events flagged                    10            10    PASS
  Events recovered after the crash            more than 0   40    PASS

Numbers
  Unique events accepted     2000 in 120 s (1000 per minute)
  Requests sent              2236 (96 without a 202, resent)
  Response time p95 / max    4 ms / 63 ms
  Largest backlog            435 events waiting or running
  Everything processed after 147 s
```

"Duplicates absorbed" is a lower bound: a request that got no answer may also have been stored. To show the checks can fail, the demo was also run against a build with the unique index made non-unique (139 overlaps) and against one that never sets `outOfOrder` (0 of 10 late events flagged). Both failed. Options: `--minutes` (2), `--rate` (1000), `--patients` (200), `--seed` (42) and `--keep`, which leaves the environment up (remove it with `docker compose -f docker-compose.demo.yml down --volumes`). It is one run on one machine, not a benchmark.

## Architecture

One NestJS application, one MongoDB collection, `events`. The collection is also the queue, and the worker runs inside the application, so accepting an event is one write.

```mermaid
flowchart LR
    Sender((Sender)) -->|POST /events| Api[Controller: validate, hash the content]
    Api -->|insert, journal write, then 202| Events[(events collection)]
    Events -->|pending| Worker[Worker, up to 200 at once per instance]
    Worker -->|atomic take, lease 30 s| Events
    Worker -->|call, 15 s timeout, event id| External[External system, 5 s]
    External -->|answer| Worker
    Worker -->|record with lease token| Events
```

States of an event, all in the same document:

```mermaid
stateDiagram-v2
    [*] --> pending: stored, 202 sent
    pending --> processing: patient free, ordering window passed
    processing --> processed: answer recorded
    processing --> processing: crash or failed call, taken again when the lease or retry wait ends
    processing --> failed: 10 attempts used
    failed --> pending: POST /v1/events/:id/retry
```

Code layout (`src/`): `infrastructure/` is technology and never imports `modules/`; a module never imports another module ([ADR 0012](docs/decisions/0012-one-module-per-business-subject.md), checked by `npm run lint`).

| Folder | What it holds |
|---|---|
| `infrastructure/config/` | Validation of the environment at startup |
| `infrastructure/database/` | MongoDB connection, write concern and time limits |
| `infrastructure/external-system/` | The external system as an abstract class, and the simulated one |
| `infrastructure/logging/` | Turns an error into a name and code, never a message |
| `modules/health/` | `GET /v1/livez` and `GET /v1/healthz` |
| `modules/events/ingestion/` | Controller, validation, identity of an event |
| `modules/events/processing/` | Worker, selector of the next event, processor, failure handler |
| `modules/events/storage/` | The only code that knows Mongoose: schema, indexes, queue, lease, results, failures, statistics |
| `modules/events/operations/` | Statistics and retry routes |
| `scripts/demo/` | The demonstration |

## How each operating condition is answered

| Condition | Solution | Where |
|---|---|---|
| 1,000 events per minute for hours, expected to grow | 5 s per event with 200 at once is `200 * 60 / 5 = 2400` per minute per instance. The call is waiting, not computing, so one process holds it. More capacity: `WORKER_CONCURRENCY` or more instances, which share the queue safely | [event-worker.ts](src/modules/events/processing/event-worker.ts), [event-queue.ts](src/modules/events/storage/event-queue.ts), [ADR 0013](docs/decisions/0013-queue-in-mongodb-worker-in-the-app.md) |
| Senders retry and repeat events | The `_id` is the SHA-256 of `patientId`, `type`, `ts` and `data` (keys sorted, `ts` normalized). MongoDB refuses a second copy, even for simultaneous sends. A repeat gets `202`, the same `id`, and is counted in `duplicates` | [event-identity.ts](src/modules/events/ingestion/event-identity.ts), [events.repository.ts](src/modules/events/storage/events.repository.ts), [ADR 0010](docs/decisions/0010-identify-an-event-by-its-content.md) |
| No guarantee of order; the result depends on the sequence | One event at a time per patient, in `ts` order, enforced by a unique partial index, so it holds across instances. A 2 s window puts in order what arrives close together. A later event is processed and flagged `outOfOrder` | [event-selector.ts](src/modules/events/processing/event-selector.ts), [event.schema.ts](src/modules/events/storage/event.schema.ts), [out-of-order.ts](src/modules/events/processing/out-of-order.ts), [ADR 0014](docs/decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md) |
| Never lost | `202` only after a write acknowledged by the journal (`w: majority, j: true`). If MongoDB does not confirm, the answer is `503` and the sender retries | [database.module.ts](src/infrastructure/database/database.module.ts), [ingest.service.ts](src/modules/events/ingestion/ingest.service.ts), [ADR 0004](docs/decisions/0004-acknowledge-events-after-durable-write.md) |
| Never counted twice | The identity above, and an outcome recorded only by the holder of the current lease token | [event-results.ts](src/modules/events/storage/event-results.ts), [ADR 0015](docs/decisions/0015-call-at-least-once-record-the-outcome-once.md) |
| Processes are killed at any moment | A 30 s lease with a unique token. An expired lease is taken over atomically while the status stays `processing`, so the patient's order holds. A graceful stop waits up to 10 s for running events. Compose restarts a dead process | [lease.ts](src/modules/events/storage/lease.ts), [event-recovery.ts](src/modules/events/storage/event-recovery.ts), [event-worker.ts](src/modules/events/processing/event-worker.ts), [docker-compose.yml](docker-compose.yml) |
| The external call fails | Retry with waits of 5 s doubling to 5 min, 10 attempts, about 20 minutes. Then `failed`, which holds the patient until `retry` | [failure-handler.ts](src/modules/events/processing/failure-handler.ts), [retry-delay.ts](src/modules/events/processing/retry-delay.ts), [ADR 0016](docs/decisions/0016-retry-then-hold-the-patient-of-a-failed-event.md) |
| The sender must get an answer at once | The controller only validates and writes. Processing never runs in the request. Measured p95 of 4 ms in the demonstration | [events.controller.ts](src/modules/events/ingestion/events.controller.ts) |

Guarantee in one line: the external call happens at least once, and the outcome is recorded once. Every call carries the event `id`, so a real external system can ignore a repeat.

## Decisions and the price of each

| Decision | Downside accepted | ADR |
|---|---|---|
| Modular monolith, `infrastructure/` apart from `modules/`; one module per subject, no module imports another | The `events` module will grow, and running the worker apart from the API needs a split | [0001](docs/decisions/0001-modular-monolith-infrastructure-and-modules.md), [0012](docs/decisions/0012-one-module-per-business-subject.md) |
| Standalone MongoDB, no replica set | No transactions and no failover. One node is a single point of failure | [0003](docs/decisions/0003-mongodb-standalone-without-replica-set.md) |
| `202` only after a durable write | Each accept waits for the journal. When MongoDB is down the sender gets `503` | [0004](docs/decisions/0004-acknowledge-events-after-durable-write.md) |
| Refuse invalid input, never change it | A sender with a small mistake gets `400` and must fix it | [0007](docs/decisions/0007-refuse-input-instead-of-changing-it.md) |
| Clinical data out of logs and errors | Harder debugging: a log has the event id and the error name only | [0008](docs/decisions/0008-keep-clinical-data-out-of-logs-and-errors.md) |
| Identity from the content | Two genuine identical events become one | [0010](docs/decisions/0010-identify-an-event-by-its-content.md) |
| Tests with mocks, and a real MongoDB where a mock proves nothing (duplicates, ordering, recovery) | The e2e tests need Docker and are slower | [0009](docs/decisions/0009-test-with-mocks.md), [0011](docs/decisions/0011-test-duplicates-against-a-real-mongodb.md), [0020](docs/decisions/0020-test-against-mongodb-what-depends-on-it.md) |
| The queue is the `events` collection, the worker runs in the app | Workers poll MongoDB, and queue and storage share one database | [0013](docs/decisions/0013-queue-in-mongodb-worker-in-the-app.md) |
| One event at a time per patient, in `ts` order, with a 2 s window | At most 12 events per minute per patient, a patient's earliest pending event is taken only once one of its pending events has waited 2 s, a late event is flagged but not corrected | [0014](docs/decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md) |
| Fixed 30 s lease, fencing by token, at-least-once call | A patient waits up to 30 s after a hard kill, clocks of the machines must agree within a few seconds, a call may repeat | [0015](docs/decisions/0015-call-at-least-once-record-the-outcome-once.md) |
| Retry, then hold the patient of a failed event instead of skipping it | One failed event stops its patient until a person acts | [0016](docs/decisions/0016-retry-then-hold-the-patient-of-a-failed-event.md) |

The other ADRs (Node.js 24, liveness apart from readiness, version in the URL, a Nest module in `infrastructure/` only where there is a provider, the operations routes inside `events`, the event id in the logs of the processing) are listed in [docs/decisions/](docs/decisions/README.md).

## Problems seen and not solved

| Problem | Consequence | Way out |
|---|---|---|
| Ceiling of 12 events per minute per patient (5 s per call, one at a time) | A patient that sends more builds a delay. More instances do not help | Group the events of a patient in one call, if the external system allows it |
| Very late events are flagged `outOfOrder` but not corrected | The external system already applied the newer events without them | Define with the owners of the clinical rules what a correction means |
| The external call can repeat (crash after the call, before recording) | A real system sees the same event twice | It must deduplicate by the event `id`, which every call carries |
| Two genuine identical events (same patient, type, `ts` and `data`) become one | A real second reading is counted as a repeat. It shows in `duplicates` | Ask senders for an event id of their own |
| Wrong sender clocks | Order follows `ts`, so a wrong clock gives a wrong order, and a `ts` far in the past is flagged late | Order by arrival when `ts` is not trusted, which changes the rules |
| An event that failed for good needs a person | The patient stays stopped until `POST /v1/events/:id/retry`. After an outage of more than 20 minutes, each blocked patient needs one call | A retry of all failed events, and an alert on `failed` |
| MongoDB is one node | A failure stops accepting events. Sent events get `503` and must be resent | A replica set |
| Retention and growth: 1,000 per minute is `1000 * 60 * 24 = 1.44` million events per day | The collection and its indexes grow without limit | Archive or delete processed events, then sharding by patient |
| `data` nested about 250 levels deep gets `503` instead of `400` | The sender retries forever. 150 levels are accepted | Limit the depth and answer `400` |
| `GET /v1/events/stats` and `POST /v1/events/:id/retry` have no authentication | Anyone who can reach the service can read counts and requeue a failed event | Authentication, which the assignment leaves out of scope |
| The statistics count of pending events takes about 100 ms per 160,000 | Near a million pending events it passes the 1 s limit of the database operations | Keep a counter |
| The 20-minute retry schedule with the default waits was not run, and out-of-memory kills and a host reboot were not tested | The schedule is covered by unit tests of the waits and by an e2e test with short waits | Run them on a longer test |

## With more time

- A broker partitioned by `patientId`, if the volume grows far beyond what polling MongoDB serves, to move order to the broker.
- Grouping a patient's events in one call, to raise the ceiling per patient.
- A MongoDB replica set, for failover and transactions.
- Retention of processed events, then sharding.
- Metrics and alerts: the age of the oldest pending event, `failed` count, attempts per event.
- Authentication on the operations routes.
- Continuous integration: lint, type check, unit and e2e tests on every change.

## Reference

### API

| Route | Purpose |
|---|---|
| `POST /events`, `POST /v1/events` | Accept one event |
| `GET /v1/livez` | `200` while the process runs, checks no dependency |
| `GET /v1/healthz` | `200` when MongoDB answers, `503` otherwise. Used by the Compose health check |
| `GET /v1/events/stats` | `{"pending":12,"processing":3,"failed":1,"oldestPendingAgeSeconds":4}`. `processed` is not counted |
| `POST /v1/events/:id/retry` | `failed` back to `pending`: `202` with the id, `404` if unknown, `409` if not `failed` |

### Events

Event fields, all required, any other field is refused:

| Field | Rule |
|---|---|
| `patientId`, `type` | Non-empty string |
| `data` | JSON object (`{}` is valid; an array or `null` is not), stored as sent, except that NestJS removes the keys `__proto__` and `constructor` |
| `ts` | RFC 3339 date and time with a time zone. A date that does not exist is refused. MongoDB keeps milliseconds |

| Response of `POST /events` | When |
|---|---|
| `202` with `{"id":"<sha-256>"}` | Stored, or already stored |
| `400` | A field is missing, invalid or unknown. The body names fields, never the values. Malformed JSON may quote a fragment of the body |
| `413` | The body is over 100 kB, the Express default |
| `503` | MongoDB does not answer. The event may still have been stored, so the sender retries |

### Duplicates

The identity of an event is the SHA-256 of `patientId`, `type`, `ts` and `data`. It is the `id` returned and the `_id` of the document. Two sends are the same event when they differ only in:

- the order of the keys in `data`, at any depth. The order of an array is part of the event;
- the time zone or trailing zeros of `ts`, for example `10:00:00Z` and `07:00:00-03:00`.

Digits of `ts` below the millisecond count: `.1231Z` and `.1239Z` are two events. A resend with a changed `ts` is a new event.

The stored document, the indexes, the lease and the processing flow are in [backend architecture §4 and §5](docs/architecture/c4/backend/architecture.md#4-persistence-and-data).

### Configuration

Read from the environment and from `.env` (`.env.example` works with the MongoDB above). All are validated at startup: a wrong one stops the application with a message that names the variable and never prints its value.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `MONGODB_URI` | required | Connection string |
| `WORKER_CONCURRENCY` | `200` | Events processed at once, per instance |
| `WORKER_POLL_INTERVAL_MS` | `500` | Wait before looking again when nothing is ready |
| `ORDERING_WINDOW_MS` | `2000` | Wait after an event is received, so a late one can be put in order |
| `LEASE_DURATION_MS` | `30000` | How long a worker owns an event. Must be longer than the timeout below |
| `EXTERNAL_SYSTEM_TIMEOUT_MS` | `15000` | Longest wait for the external system |
| `RETRY_DELAY_MS` | `5000` | First wait after a failure, doubling up to 5 minutes |
| `MAX_ATTEMPTS` | `10` | Attempts before `failed`. Crashes count |
| `EXTERNAL_SYSTEM_DELAY_MS` | `5000` | Duration of the simulated call |
| `EXTERNAL_SYSTEM_FAILURE_RATE` | `0` | Share of simulated calls that fail, `0` to `1` |

### Tests

`npm test` runs 182 tests with mocks, no Docker. `npm run test:e2e` runs 31 tests against a real MongoDB (`docker compose up -d mongo` first) in a database of its own that is dropped at the end: duplicates, processing, ordering with three instances, recovery after an abandoned lease and a lost lease, and failures with retry. They read `E2E_MONGODB_URL` (default `mongodb://127.0.0.1:27017`). What each spec covers is in [backend architecture §7](docs/architecture/c4/backend/architecture.md#7-testing).

### Scripts

| Command | Purpose |
|---|---|
| `npm run build`, `npm run start:dev`, `npm run start:prod` | Compile, run in watch mode, run the build |
| `npm test`, `npm run test:e2e` | Unit tests, tests with a real MongoDB |
| `npm run demo` | The demonstration |
| `npm run typecheck` | Types of `src/` and `scripts/` |
| `npm run lint` | oxlint, which also enforces the module boundaries |
| `npm run format` | Prettier |
