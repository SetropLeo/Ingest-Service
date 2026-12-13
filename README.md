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
{"id":"6b1d8c9e542ae4339d8e44fb"}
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

Not done yet: stored events are not processed.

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

The tests call the routes over HTTP with the MongoDB health check and the event repository mocked, so they need neither Docker nor a database. They also cover how the identity of an event is derived. They cover `GET /v1/livez` answering `200` even when MongoDB is down without calling the check, `GET /v1/healthz` answering `200` and `503`, and `POST /events` and `POST /v1/events` with the repository mocked: `202`, each reason for `400`, `503` when storing fails, and a log of that failure without clinical data.

```bash
docker compose up -d mongo
npm run test:e2e
```

These tests run the application against a real MongoDB, only for duplicate events: 50 simultaneous sends, other notation of the same event, and events that differ. They use a database of their own, created for the run and dropped at the end, never `ingest`. They read the MongoDB address from `E2E_MONGODB_URL` (default `mongodb://127.0.0.1:27017`) and fail with an error if it is not reachable.

## Configuration

The application reads these variables from the environment and from a `.env` file. `.env.example` has values that work against the MongoDB started above.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `PORT` | No | `3000` | HTTP port of the API |
| `MONGODB_URI` | Yes | none | MongoDB connection string. The application does not start without it |

## Scripts

| Command | Purpose |
|---|---|
| `npm run build` | Compile to `dist/` |
| `npm run start:dev` | Start in watch mode |
| `npm run start:prod` | Run the compiled build |
| `npm test` | Run the tests, without Docker |
| `npm run test:e2e` | Run the duplicate-event tests against a real MongoDB |
| `npm run lint` | Lint `src/` with oxlint |
| `npm run format` | Format `src/` with Prettier |
