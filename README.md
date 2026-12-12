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

The tests call the routes over HTTP with the MongoDB health check mocked, so they need neither Docker nor a database. They cover `GET /v1/livez` answering `200` even when MongoDB is down without calling the check, and `GET /v1/healthz` answering `200` and `503`.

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
