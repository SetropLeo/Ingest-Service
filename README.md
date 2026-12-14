# Ingest Service

A NestJS and MongoDB service that accepts patient events over HTTP, processes each one in the background and stores the result. Processing calls a slow external system, simulated here with a real 5 second delay per event. The data is clinical: an event must not be lost or counted twice, the events of one patient must be applied in order, and a sender must get its answer at once.

**Contents**

- Try it: [Run it](#run-it) · [See it hold up](#see-it-hold-up) · [Tests](#tests)
- Design: [Architecture](#architecture) · [Operating conditions](#how-each-operating-condition-is-answered) · [Decisions and trade-offs](#decisions-and-trade-offs) · [Known limits](#known-limits) · [With more time](#with-more-time)
- [Reference](#reference): [API](#api), [events](#events), [duplicates](#duplicates), [configuration](#configuration), [scripts](#other-scripts)

More detail is in [docs/](docs/README.md).

## Run it

You need Docker with Compose, which also provides MongoDB. Node.js 24 and npm are needed only for the demo, the tests and running the API on your machine. The commands are bash: on Windows use Git Bash or WSL, because Windows PowerShell 5.1 does not run them as written.

Start the service and send one event:

```bash
docker compose up --build --wait
curl -i -X POST http://localhost:3000/events -H 'Content-Type: application/json' \
  -d '{"patientId":"p1","type":"heart-rate","data":{"bpm":72},"ts":"2026-12-12T10:00:00Z"}'
```

No route reads events, so look in the database. The event is `processed` about 7 seconds after the `202`:

```bash
docker compose exec mongo mongosh ingest --quiet --eval 'db.events.find()'
```

With the default settings the simulated call never fails, so you cannot produce a `failed` event by hand; failure and retry are covered by the [e2e tests](#tests).

Stop with `docker compose down`. Add `-v` to delete the data too, which is also how to clear data left by an older local run.

To run the API on your machine instead, stop the containers first (both use port 3000), then start only MongoDB and the API:

```bash
docker compose up -d mongo
cp .env.example .env && npm ci && npm run start:dev
```

## See it hold up

```bash
npm ci
npm run demo
```

It needs Docker and Node.js 24 and takes about 3 minutes plus the first image build. It starts MongoDB and two instances of the API, with the real 5 second delay, in its own Compose project (`ingest-demo`, ports 3101, 3102 and 27117), and removes them at the end, also on failure and on Ctrl+C. Then it:

1. sends 1,000 unique events per minute for 2 minutes, from 200 patients, in small bursts per patient;
2. repeats about 10% of them: at the same moment, later, or written another way (other key order, other time zone);
3. sends events of a patient out of order, and 10 of them very late;
4. kills one instance with `SIGKILL` while it runs events, and starts it again 10 seconds later, while the sender resends what got no `202`;
5. waits for the queue to empty and compares the database with what the sender knows. Any failed check makes the command exit with code 1.

Output of a run (one machine, not a benchmark):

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
  Events recovered after the crash            more than 0   45    PASS

Numbers
  Unique events accepted     2000 in 120 s (1000 per minute)
  Requests sent              2236 (98 without a 202, resent)
  Response time p95 / max    5 ms / 42 ms
  Largest backlog            453 events waiting or running
  Everything processed after 147 s
```

"Duplicates absorbed" is a lower bound: a request that got no answer may also have been stored. To show that the checks can fail, an earlier version of the demo was run against two broken builds, and both failed: with a non-unique index (139 overlaps) and without ever setting `outOfOrder` (0 of 10 late events flagged).

Options: `--minutes` (2), `--rate` (1000), `--patients` (200), `--seed` (42; the same seed generates the same events) and `--keep`, which leaves the environment up (remove it with `docker compose -f docker-compose.demo.yml down --volumes`).

## Tests

```bash
npm ci
npm test                                          # 123 tests with mocks, no Docker
docker compose up -d mongo && npm run test:e2e    # 32 tests against a real MongoDB
```

| Command | Covers |
|---|---|
| `npm test` | Validation, identity, routes, worker, failures and retry delay, out-of-order rule, configuration, health, simulated external system |
| `npm run test:e2e` | What depends on MongoDB: duplicates, indexes, order across three instances, abandoned and lost leases, failures and retry |

Only the e2e tests check the queries in `modules/events/repositories/`. They read `E2E_MONGODB_URL` (default `mongodb://127.0.0.1:27017`). What no command covers is in [backend architecture §7](docs/architecture/c4/backend/architecture.md#7-testing).

## Architecture

One NestJS application and one MongoDB collection, `events`. The collection is also the queue, and the worker runs inside the application, so accepting an event is one write.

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

An event is `pending`, then `processing`, then `processed`. After 10 attempts it is `failed`, until the retry route puts it back in `pending` ([states](docs/architecture/c4/backend/architecture.md#53-event-states)).

```text
src/
  modules/events/    controller, service, repositories; the worker is in processing/
  modules/health/    GET /healthz
  config/  common/  database/  integrations/
test/                e2e tests against a real MongoDB
scripts/demo/        the demonstration
```

A feature module never imports another, which `npm run lint` checks. Details: [backend architecture](docs/architecture/c4/backend/architecture.md#3-modules--internal-organization).

## How each operating condition is answered

| Condition | Answer | Code |
|---|---|---|
| 1,000 events per minute for hours, and growing | 200 calls at once per instance: `200 * 60 / 5 = 2400` per minute, as a call is waiting, not computing. To grow: `WORKER_CONCURRENCY` or more instances | [event-worker.ts](src/modules/events/processing/event-worker.ts), [event-queue.ts](src/modules/events/repositories/event-queue.ts) |
| Senders retry and repeat events | The `_id` is a hash of the [content](#duplicates), so MongoDB refuses a second copy, even of simultaneous sends. A repeat is counted and gets `202` with the same `id` | [event-identity.ts](src/modules/events/event-identity.ts), [events.repository.ts](src/modules/events/repositories/events.repository.ts) |
| No guarantee of order | One event at a time per patient, in `ts` order, held across instances by a unique partial index. A 2 s window orders close arrivals; a later one is flagged `outOfOrder` | [event-selector.ts](src/modules/events/processing/event-selector.ts), [event.schema.ts](src/modules/events/schemas/event.schema.ts), [out-of-order.ts](src/modules/events/processing/out-of-order.ts) |
| Never lost | `202` only after a write acknowledged by the journal; else `503` and the sender retries | [database.module.ts](src/database/database.module.ts), [events.service.ts](src/modules/events/events.service.ts) |
| Never counted twice | The identity above, and only the holder of the current lease records an outcome | [event-results.ts](src/modules/events/repositories/event-results.ts) |
| Processes killed at any moment | An expired 30 s lease is taken over, and the patient's order holds. A graceful stop waits up to 10 s. Compose restarts a dead process | [event-queue.ts](src/modules/events/repositories/event-queue.ts), [event-worker.ts](src/modules/events/processing/event-worker.ts), [docker-compose.yml](docker-compose.yml) |
| The external call fails | Waits of 5 s doubling to 5 min, 10 attempts, about 20 minutes; then `failed`, which holds the patient | [failure-handler.ts](src/modules/events/processing/failure-handler.ts), [retry-delay.ts](src/modules/events/processing/retry-delay.ts) |
| The sender needs an answer at once | The request only validates and writes (p95 of 5 ms in the run above) | [events.controller.ts](src/modules/events/events.controller.ts) |

The external call happens at least once and its outcome is recorded once. Every call carries the event `id`, so a real external system can ignore a repeat.

## Decisions and trade-offs

| Decision | Why | Price accepted | ADR |
|---|---|---|---|
| Modular monolith of NestJS feature modules with layers | Usual NestJS layout; the rules of an event in one place | `Event` type tied to Mongoose; running the worker apart needs a split | [0011](docs/decisions/0011-nestjs-feature-modules-with-layers.md) |
| Standalone MongoDB | Every operation touches one document; one container | No transactions, no failover | [0002](docs/decisions/0002-mongodb-standalone.md) |
| `202` only after a durable write | An answered event survives a crash | Each accept waits for the journal | [0003](docs/decisions/0003-acknowledge-after-durable-write.md) |
| Refuse invalid input | What is stored is what was sent | A sender must fix even a small mistake | [0004](docs/decisions/0004-refuse-input-instead-of-changing-it.md) |
| No clinical data in logs and errors | Logs travel further than the database | Harder debugging: event `id` and error name only | [0005](docs/decisions/0005-keep-clinical-data-out-of-logs.md) |
| Identity from the content | The contract has no event id | Two genuine identical events become one | [0006](docs/decisions/0006-identify-an-event-by-its-content.md) |
| Queue in MongoDB, worker in the app | One write accepts and enqueues | Polling; queue and storage share a database | [0007](docs/decisions/0007-queue-in-mongodb-worker-in-the-app.md) |
| One event at a time per patient, in `ts` order | The result depends on the sequence | 12 events per minute per patient, 2 s of added wait, late events only flagged | [0008](docs/decisions/0008-one-event-per-patient-in-ts-order.md) |
| Lease with a token, at-least-once call | A call cannot be part of a database write | Up to 30 s of wait after a kill; a call may repeat | [0009](docs/decisions/0009-call-at-least-once-record-once.md) |
| Retry, then hold the patient | Skipping could leave a wrong clinical state | A failed event stops its patient until a person acts | [0010](docs/decisions/0010-retry-then-hold-the-patient.md) |
| Mocks, plus a real MongoDB where a mock proves nothing | `npm test` needs no Docker | A second, slower command | [testing](docs/architecture/c4/backend/architecture.md#7-testing) |

## Known limits

Problems seen and not solved. Smaller ones are listed in [backend architecture §9](docs/architecture/c4/backend/architecture.md#9-open-items).

| Problem | Consequence | Way out |
|---|---|---|
| 12 events per minute per patient | A busier patient builds a delay; more instances do not help | Group a patient's events in one call, if the external system allows it |
| Very late events are only flagged | The external system already applied the newer events without them | Define with the owners of the clinical rules what a correction means |
| The external call can repeat | A real system sees the same event twice | It must deduplicate by the event `id` |
| Two genuine identical events become one | A second real reading counts as a repeat (visible in `duplicates`) | Ask senders for an event id of their own |
| Wrong sender clocks | Wrong order; a `ts` far in the past is flagged late | Order by arrival, which changes the rules |
| A failed event needs a person | After an outage over 20 minutes, one `retry` per blocked patient | Retry all failed events, and alert on `failed` |
| MongoDB is one node | A failure stops intake | A replica set |
| 1.44 million events per day at 1,000 per minute | Collection and indexes grow without limit | Archive or delete processed events, then shard by patient |
| `data` nested about 250 levels deep gets `503` | The sender retries forever (150 levels are accepted) | Limit the depth and answer `400` |
| No authentication on the retry route | Anyone who reaches the service can requeue a failed event | Authentication, out of scope in the assignment |
| Not run: the 20-minute retry schedule, out-of-memory kills, a host reboot | The schedule rests on unit tests of the waits and an e2e test with short ones | A longer test |

## With more time

Besides the ways out above:

- A broker partitioned by `patientId`, if the volume outgrows polling MongoDB, to move ordering into the broker.
- Metrics and alerts: age of the oldest pending event, `failed` count, attempts per event.
- A route that shows the size of the queue. Today only the database shows it.
- Continuous integration: lint, type check, unit and e2e tests on every change.

## Reference

### API

| Route | Purpose |
|---|---|
| `POST /events` | Accept one event |
| `GET /healthz` | `200` when MongoDB answers, `503` otherwise. Used by the Compose health check |
| `POST /events/:id/retry` | `failed` back to `pending`: `202` with the id, `404` if unknown, `409` if not `failed` |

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

The stored document is described in [backend architecture §4](docs/architecture/c4/backend/architecture.md#4-persistence-and-data).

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

### Other scripts

| Command | Purpose |
|---|---|
| `npm run build`, `npm run start:dev`, `npm run start:prod` | Compile, run in watch mode, run the build |
| `npm run typecheck` | Types of `src/`, `test/` and `scripts/` |
| `npm run lint` | oxlint, which also enforces the module boundaries |
| `npm run format` | Prettier |
