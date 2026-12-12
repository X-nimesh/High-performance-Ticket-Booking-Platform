# TechKraft Booking Platform

A small booking-platform scaffold for the Senior Software Engineer assignment.

The frontend, API transport, PostgreSQL schema, TypeORM migrations, and browser-session
flow are implemented. The booking transaction itself is intentionally reserved for Nimesh.

> **Status:** local scaffold. `POST /api/bookings` still returns `501`. No AWS deployment
> exists, and no benchmark or production-readiness claim is made.

## Stack

- NestJS 11 with the Fastify adapter
- React 19 with Vite and TypeScript
- PostgreSQL 16
- TypeORM migrations
- pnpm workspaces
- Docker Compose for local development
- Terraform scaffold for a proposed AWS deployment

The runtime is deliberately small: there is no Prometheus, Grafana, OpenTelemetry, Pino,
rate limiter, or backpressure layer. The API prints one console line per request with the
method, path, status, and duration.

## Repository layout

```text
apps/api                 NestJS API, TypeORM data source and migrations
apps/web                 React/Vite booking console
docs                     Architecture, decisions, deployment, AI usage, human guide
infra/terraform          Proposed AWS infrastructure (not applied)
scripts/migrate.sh       Guarded TypeORM migration runner
docker-compose.yml       PostgreSQL, API, and frontend
```

API feature code lives under `apps/api/src/modules`. Shared database code stays under
`apps/api/src/database`.

## What works

- `GET /api/health/live` — process liveness.
- `GET /api/health/ready` — PostgreSQL readiness.
- `POST /api/users/session` — creates or refreshes a browser-session user by `sessionId`.
- `POST /api/bookings` — validates the request and returns `501` by design.
- The React console saves name, email, and a generated session ID in `localStorage`,
  upserts them through the users endpoint, and sends the customer object with booking
  requests.
- The console renders the real HTTP status, latency, request ID, response body, and request
  payload. It never converts a failure into a fake success.

The browser session is convenience state, not authentication. The API treats all browser
values as untrusted.

## Local development

```bash
pnpm install
cp .env.example .env
docker compose --profile app up -d postgres
pnpm migrate
pnpm dev
```

`pnpm migrate` fails closed unless both values are set:

```bash
ALLOW_DB_MIGRATIONS=true MIGRATION_KIND=expand pnpm migrate
```

Migrations never run automatically at API startup. Runtime schema synchronisation is
disabled.

Run the full local stack in containers:

```bash
docker compose --profile app up -d --build
```

- Frontend: `http://localhost:8080`
- API: `http://localhost:3000`
- PostgreSQL: `localhost:5432`

## Commands

```bash
pnpm dev                 # API + web in watch mode
pnpm dev:api
pnpm dev:web
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration    # requires PostgreSQL
pnpm migrate             # requires the explicit guard values
```

## Booking boundary

`apps/api/src/modules/bookings/bookings.service.ts` contains the reserved marker. Nimesh
owns the booking transaction, inventory mutation, locking, idempotency, payment behaviour,
and correctness tests.

```typescript
// #nimesh_here
// TODO: Implement the booking transaction, inventory update, idempotency handling,
// and double-booking protection in the database.
// TODO: Record metrics at the appropriate business transaction boundaries.
// #nimesh_end_here
```

Do not treat the `501` response, a healthy local stack, or any local test as evidence that
the booking engine is correct or that the production targets are met.

## Documentation

- [Progress log](PROGRESS.md)
- [AI usage](docs/AI_USAGE.md)
- [Human implementation guide](docs/HUMAN_IMPLEMENTATION.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Architecture overview](docs/architecture/overview.md)
- [ADR index](docs/decisions/README.md)
- [Terraform scaffold](infra/terraform/README.md)
