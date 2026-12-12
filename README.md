# Ingest Service

Data ingestion service built with NestJS.

## Prerequisites

- Docker with Docker Compose, to run in a container.
- Node.js 24 and npm, to run without Docker.

## Run with Docker

```bash
docker compose up --build
```

The API listens on `http://localhost:3000`. It has no routes yet, so any request returns `404`.

Stop it with `docker compose down`.

## Run without Docker

```bash
npm ci
npm run start:dev
```

The port can be changed with the `PORT` environment variable (default `3000`).

## Scripts

| Command | Purpose |
|---|---|
| `npm run build` | Compile to `dist/` |
| `npm run start:dev` | Start in watch mode |
| `npm run start:prod` | Run the compiled build |
| `npm run lint` | Lint `src/` with oxlint |
| `npm run format` | Format `src/` with Prettier |
