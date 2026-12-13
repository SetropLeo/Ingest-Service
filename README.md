# Ingest Service

Data ingestion service built with NestJS and MongoDB.

## Prerequisites

- Docker with Docker Compose, to run in a container.
- Node.js 24 and npm, to run without Docker.

## Run with Docker

```bash
docker compose up --build
```

This starts MongoDB and the API. The API waits for MongoDB to be healthy, then listens on `http://localhost:3000`. Add `--wait` to make the command return only once both containers are healthy.

Stop it with `docker compose down`. Add `-v` to also delete the MongoDB data volume.

## Run without Docker

Start only MongoDB, which is published on `127.0.0.1:27017`:

```bash
docker compose up -d mongo
```

Then run the API on your machine:

```bash
cp .env.example .env
npm ci
npm run start:dev
```

## Events

`POST /events` accepts one event and answers `202` only after it is written to disk in MongoDB. `POST /v1/events` is the same route with the version in the URL.

```bash
curl -i -X POST http://localhost:3000/events \
  -H 'Content-Type: application/json' \
  -d '{"patientId":"p1","type":"heart-rate","data":{"bpm":72},"ts":"2026-12-12T10:00:00Z"}'
```

```text
HTTP/1.1 202 Accepted
{"id":"9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"}
```

| Field | Rule |
|---|---|
| `patientId` | Non-empty string |
| `type` | Non-empty string |
| `data` | JSON object, stored as sent, including keys that contain `$` or `.`, except that keys named `__proto__` or `constructor` are removed by NestJS. `{}` is valid; an array or `null` is not |
| `ts` | RFC 3339 date and time with a time zone, e.g. `2026-12-12T10:00:00Z` or `2026-12-12T07:00:00-03:00`. Dates that do not exist, such as 30 February, are refused. MongoDB keeps milliseconds, so finer precision is truncated |

Any other field is refused.

| Response | When |
|---|---|
| `202` with `{"id":"..."}` | The event is stored, or was already stored. The `id` identifies the event by its content (see Duplicates) |
| `400` | A field is missing, invalid or unknown. The body names the fields and never repeats the values sent. Malformed JSON also gets `400`, and that message may quote a fragment of the body |
| `413` | The body is larger than 100 kB, the Express default |
| `503` | MongoDB is stopped or does not answer. The API answers within a few seconds so the sender can retry. The event may still have been stored if the failure happened while the write was being confirmed |

### Processing

Every accepted event is then processed in the background. The `events` collection is also the queue, so accepting an event is one write and nothing else has to run.

```text
pending ──► processing ──► processed
 (stored)   (a worker took it)  (answer saved)
```

| Field | Meaning |
|---|---|
| `status` | `pending` when stored, `processing` once a worker took it, `processed` when the answer is saved. A repeated send never changes it |
| `startedAt` | When a worker took the event |
| `processedAt` | When the processing finished |
| `outcome` | What the external system answered |

A worker takes the oldest pending event (smallest `ts`) with one atomic MongoDB update that finds it and marks it `processing`, so two workers, even in different instances, never take the same event. The index `{ status: 1, ts: 1 }` finds it without reading the collection. The application creates it at startup and waits for it before the worker starts. If it cannot be created, the application does not start.

The worker keeps up to `WORKER_CONCURRENCY` events running at once and takes the next one as soon as a slot is free, without waiting for the others. With nothing pending it waits `WORKER_POLL_INTERVAL_MS` before looking again. The external system is simulated: it waits `EXTERNAL_SYSTEM_DELAY_MS` (5 s) and answers `{"result":"ok"}`. Each call carries the id of the event.

With 5 s per event, 200 at once is a capacity of `200 * 60 / 5 = 2400` events per minute, against the 1000 per minute expected. The 5 s is waiting, not computing, so one Node process holds 200 of them easily. To run more, raise `WORKER_CONCURRENCY` or start more instances.

Logs name the event `id` and the name and code of an error, never `patientId`, `data` or an error message.

Why the queue is in MongoDB and not in a broker: a broker needs a second write per event, which can be lost or doubled if the process stops between the two, and one more service to run. The cost is that workers ask MongoDB at intervals. At this volume that is far below what MongoDB handles. With a much higher volume, a broker partitioned by `patientId` would pay off.

Current limitations:

- Events of the same patient can run at the same time and out of order.
- Nothing recovers events if the process stops: those in `processing` stay there.
- Nothing is drained at shutdown: the worker only stops taking events and does not wait for the ones running, which stay in `processing`.
- A failed call to the external system is not retried and there is no `failed` status: the event stays in `processing`.
- Data stored before this change has no `status`, so it is never processed. To clear local data, run `docker compose down -v`.

### Duplicates

Senders resend events that time out, sometimes at the same moment, and an event has no identifier of its own. The service derives one from the content: the SHA-256 of `patientId`, `type`, `ts` and `data`. It is the `id` and the `_id` of the document, so MongoDB refuses a second copy, even when the sends are simultaneous. The same event sent any number of times is one document, and every send gets `202` with the same `id`. The document counts the repeats in `duplicates` (0 for an event sent once), and `receivedAt` stays that of the first arrival.

Two sends are the same event when they differ only in:

- the order of the keys in `data`, at any depth. The order of an array is part of the event.
- the time zone of `ts`, for example `10:00:00Z` and `07:00:00-03:00`, or trailing zeros, such as `.1Z` and `.100Z`.

Digits of `ts` below the millisecond count, although MongoDB keeps only milliseconds: `.1231Z` and `.1239Z` are two events.

Accepted downsides:

- Two distinct events that are identical in everything, including `ts`, become one. The repeat shows in `duplicates`.
- A resend with a changed `ts` is a new event. There is no way to tell.
- Documents stored before this change have an `ObjectId` as `_id`, not this hash. To clear local data, run `docker compose down -v`.

## Health checks

| Route | Answers | Used for |
|---|---|---|
| `GET /v1/livez` | `200` with `{"status":"ok"}` while the process runs. It checks no dependency | Telling whether the process is alive. Restarting the API does not fix a database that is down, so it ignores MongoDB |
| `GET /v1/healthz` | `200` when MongoDB is reachable, `503` when it is not. The body lists the MongoDB check and never includes the connection string | Telling whether the API can do its work. Docker Compose uses it as the health check of the `api` service |

```bash
curl -i http://localhost:3000/v1/livez
curl -i http://localhost:3000/v1/healthz
```

## Tests

```bash
npm test
```

The tests call the routes over HTTP with the MongoDB health check and the event repository mocked, so they need neither Docker nor a database. They also cover how the identity of an event is derived, the validation of the environment, the simulated external system, and the worker (concurrency limit, taking the next event without waiting, surviving a database error or a failing event, stopping at shutdown). They cover `GET /v1/livez` answering `200` even when MongoDB is down without calling the check, `GET /v1/healthz` answering `200` and `503`, and `POST /events` and `POST /v1/events` with the repository mocked: `202`, each reason for `400`, `503` when storing fails, and a log of that failure without clinical data.

```bash
docker compose up -d mongo
npm run test:e2e
```

These tests run the application against a real MongoDB. For duplicate events: 50 simultaneous sends, other notation of the same event, and events that differ. For processing, with a fake external system: the index exists once the application is up, an event goes from `pending` to `processed` with `outcome`, `startedAt` and `processedAt`, `POST` answers fast while every slot is busy, and two instances on one database call the external system exactly once per event. They use a database of their own, created for the run and dropped at the end, never `ingest`. They read the MongoDB address from `E2E_MONGODB_URL` (default `mongodb://127.0.0.1:27017`) and fail with an error if it is not reachable.

## Configuration

The application reads these variables from the environment and from a `.env` file. `.env.example` has values that work against the MongoDB started above.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `PORT` | No | `3000` | HTTP port of the API |
| `MONGODB_URI` | Yes | none | MongoDB connection string. The application does not start without it |
| `WORKER_CONCURRENCY` | No | `200` | Events processed at the same time, per instance |
| `WORKER_POLL_INTERVAL_MS` | No | `500` | Wait before looking again when no event is pending |
| `EXTERNAL_SYSTEM_DELAY_MS` | No | `5000` | Duration of the simulated call to the external system |

All variables are validated at startup. A missing or invalid one stops the application with a message that names the variable and never prints its value.

## Scripts

| Command | Purpose |
|---|---|
| `npm run build` | Compile to `dist/` |
| `npm run start:dev` | Start in watch mode |
| `npm run start:prod` | Run the compiled build |
| `npm test` | Run the tests, without Docker |
| `npm run test:e2e` | Run the tests that need a real MongoDB |
| `npm run lint` | Lint `src/` with oxlint. It also fails when a module imports another module, when `infrastructure/` imports a module, or when `ingestion`, `processing` or `storage` imports a sibling folder other than `storage` |
| `npm run format` | Format `src/` with Prettier |
