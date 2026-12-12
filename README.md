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
| `202` with `{"id":"..."}` | The event is stored. The `id` is the MongoDB document id |
| `400` | A field is missing, invalid or unknown. The body names the fields and never repeats the values sent. Malformed JSON also gets `400`, and that message may quote a fragment of the body |
| `413` | The body is larger than 100 kB, the Express default |
| `503` | MongoDB is stopped or does not answer. The API answers within a few seconds so the sender can retry. The event may still have been stored if the failure happened while the write was being confirmed |

Not done yet: duplicates are not detected, so a retried event is stored twice, and stored events are not processed.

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

The tests call the routes over HTTP with the MongoDB health check and the event repository mocked, so they need neither Docker nor a database. They cover `GET /v1/livez` answering `200` even when MongoDB is down without calling the check, `GET /v1/healthz` answering `200` and `503`, and `POST /events` and `POST /v1/events` with the repository mocked: `202`, each reason for `400`, `503` when storing fails, and a log of that failure without clinical data.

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
| `npm test` | Run the tests |
| `npm run lint` | Lint `src/` with oxlint |
| `npm run format` | Format `src/` with Prettier |
