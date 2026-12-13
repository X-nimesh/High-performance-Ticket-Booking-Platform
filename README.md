# TechKraft Booking Platform

A small booking platform for the Senior Software Engineer assignment.

The API and React console implement the local booking flow: browser session, event
catalogue, PostgreSQL transaction with row-level locking, idempotent booking writes, and
session-scoped booking history. It is still a local scaffold, not a production deployment.

> **Status:** local implementation. The booking transaction and row lock are implemented and
> covered by integration/concurrency tests. No AWS deployment exists, and no benchmark,
> throughput, SLO, or production-readiness claim is made.

## Stack

- NestJS 11 with the Fastify adapter
- React 19 with Vite and TypeScript
- PostgreSQL 16
- TypeORM migrations
- pnpm workspaces
- Docker Compose for local development
- Terraform scaffold for a proposed AWS deployment, plus a separate cost-aware
  free-account sandbox

The runtime is deliberately small: there is no Prometheus, Grafana, OpenTelemetry, Pino,
rate limiter, or backpressure layer. The API prints one console line per request with the
method, path, status, and duration.

## Repository layout

```text
apps/api                 NestJS API, TypeORM data source and migrations
apps/web                 React/Vite booking console
docs                     Architecture, performance, decisions, deployment, AI usage
infra/terraform          Proposed AWS infrastructure (not applied)
scripts/migrate.sh       Guarded TypeORM migration runner
scripts/seed.sh          Guarded local/demo data seeder
scripts/test-double-booking.sh  Local concurrent-booking check
docker-compose.yml       PostgreSQL, API, and frontend
```

API feature code lives under `apps/api/src/modules`. Shared database code stays under
`apps/api/src/database`.

## What works

- `GET /api/health/live` — process liveness.
- `GET /api/health/ready` — PostgreSQL readiness.
- `POST /api/users/session` — creates or refreshes a browser-session user by `sessionId`.
- `GET /api/events` — returns events with their ticket types for the booking console.
- `POST /api/bookings` — creates a booking in one PostgreSQL transaction, locks the
  selected ticket type, checks remaining seats, decrements inventory, and inserts the
  booking.
- `GET /api/bookings?sessionId=...` — returns up to 20 bookings for that browser session.
- `GET /api/docs` — Swagger UI; `/api/docs-json` serves the document.
- `pnpm seed` — inserts guarded local demo events and ticket types; no bookings.
- `pnpm test:double-booking` — creates a temporary one-seat ticket type, fires concurrent
  booking requests, checks that inventory is not oversold, and removes the test rows.
- The React console saves name, email, and a generated session ID in `localStorage`,
  upserts them through the users endpoint, and sends the customer object with booking
  requests.
- The booking form loads events from `GET /api/events` and takes ticket types from the
  selected event. Sold-out ticket types are disabled.
- A successful booking refreshes the event options and the session's server booking list.
- The console renders the real HTTP status, latency, request ID, response body, and request
  payload. It never converts a failure into a fake success.

The browser session is convenience state, not authentication. The API treats all browser
values as untrusted.

## Main business logic and performance path

The main booking logic is in
`apps/api/src/modules/bookings/bookings.service.ts`:

- `createBooking` normalizes the request, checks the idempotency key, starts a TypeORM
  `QueryRunner` transaction, and locks the selected `ticket_types` row with
  `pessimistic_write`.
- It verifies the ticket type belongs to the selected event, checks `available_seats`,
  decrements inventory, upserts the browser-session user, inserts the booking, and commits.
- Any failure rolls back the transaction, so inventory and booking rows stay consistent.
- Replaying the same idempotency key with the same payload returns the existing booking
  without taking more seats. Reusing the key with a different payload returns `409`.
- `bookings.unit_price` is an integer column, so the service stores minor units (cents) to
  avoid truncating decimal ticket prices.
- `getBookingsForSession` returns only bookings belonging to the supplied browser session.

The HTTP boundary is `bookings.controller.ts`. The schema is in
`apps/api/src/database/migrations`. The frontend is in
`apps/web/src/components/BookingConsole.tsx`.

See [docs/PERFORMANCE.md](docs/PERFORMANCE.md) for the transaction scope, lock scope,
concurrency test, and the explicit list of things that were **not** measured.

## Local double-booking check

With the API and Docker Compose PostgreSQL running:

```bash
pnpm test:double-booking
```

The default creates one seat and sends two concurrent booking requests. It expects exactly
one `201`, one `409`, zero remaining seats, and one booking row. A stronger local check:

```bash
REQUESTS=10 TOTAL_SEATS=1 pnpm test:double-booking
```

The script creates its own event, ticket type, users, and bookings, then removes them on
exit. Set `KEEP_TEST_DATA=true` to keep the temporary rows for inspection. Override
`BASE_URL` if the API is not on `http://127.0.0.1:3000`.

Actual local results:

- 2 requests / 1 seat: 1 confirmed, 1 conflict, 0 remaining, 1 booking row.
- 10 requests / 1 seat: 1 confirmed, 9 conflicts, 0 remaining, 1 booking row.

These are local correctness checks, not production traffic or capacity evidence.

## Request lifecycle

1. The browser saves name, email, and a generated session ID in `localStorage`.
2. `POST /api/users/session` upserts the user by session ID in PostgreSQL.
3. `GET /api/events` returns events with nested ticket types.
4. `POST /api/bookings` opens a PostgreSQL transaction, locks the ticket type row, checks
   inventory, decrements seats, inserts the booking, and commits.
5. The frontend refreshes `GET /api/events` and `GET /api/bookings?sessionId=...` so the
   selector and server booking list reflect the result.

## Ownership and evidence boundary

Implemented on Nimesh's explicit request for this exercise:

- booking transaction, inventory mutation, row-level locking, and double-booking
  prevention;
- idempotency replay/conflict handling;
- browser-session user upsert inside the booking path;
- session-scoped booking history and frontend booking state;
- PostgreSQL integration tests, including concurrent last-seat and concurrent same-key
  idempotency cases.

Still human-owned or not claimed:

- payment behaviour;
- production sizing, connection-pool tuning, indexes, isolation-level changes, retry
  policy, and capacity decisions;
- migration compatibility, approval, canary, and rollback policy;
- AWS account/state/TLS/DNS/security decisions and any deployment;
- throughput, latency, SLO, availability, or production-readiness claims;
- dashboards, metrics, benchmarks, or human review evidence.

No fabricated benchmark, deployment, dashboard, or review is presented. A local `200` or a
passing local test is not production readiness.

## Event catalogue and Swagger

`GET /api/events` is a simple read endpoint. It joins each event to its ticket types,
orders events by start time, and orders ticket types by price. The response is the source
of the frontend's event and ticket type selectors. Event visibility and filtering policy
remain human-owned; the markers in `apps/api/src/modules/events/events.repo.ts` and
`events.service.ts` are preserved.

The seeded events and ticket types are local demo fixtures, not real inventory or pricing.
Run `ALLOW_DB_SEED=true pnpm seed` before expecting options in the frontend.

The event entity now lives in `modules/events`, while the ticket type entity remains in
`modules/bookings`. Two compatibility re-exports keep the existing `//no-ai` imports working;
the canonical entity definitions were not changed. Nimesh approved keeping these shims for
now, and they can be removed when the entity move is completed.

Swagger UI is at `http://localhost:3000/api/docs`. It is generated from the controllers and
is documentation only; it is not authentication or a production API gateway.

## Local development

```bash
pnpm install
cp .env.example .env
docker compose --profile app up -d postgres
set -a; source .env; set +a
ALLOW_DB_MIGRATIONS=true MIGRATION_KIND=expand pnpm migrate
ALLOW_DB_SEED=true pnpm seed
pnpm dev
```

`pnpm migrate` fails closed unless `ALLOW_DB_MIGRATIONS=true`, `MIGRATION_KIND=expand`,
and `DATABASE_URL` are set:

```bash
ALLOW_DB_MIGRATIONS=true MIGRATION_KIND=expand pnpm migrate
```

Migrations never run automatically at API startup. Runtime schema synchronisation is
disabled.

`pnpm seed` also fails closed unless `ALLOW_DB_SEED=true` and `DATABASE_URL` are set. It
inserts local demo events and ticket types with fixed UUIDs, so re-running it does not
duplicate rows and does not reset `available_seats`. It does not seed bookings. The seeded
rows are local fixtures, not real inventory or pricing data.

Run the full local stack in containers with live reload:

```bash
pnpm dev:docker
```

or, equivalently:

```bash
docker compose --profile app up --build
```

The API and frontend containers bind-mount this repository. Nest watches `apps/api` and
Vite serves `apps/web` with HMR, so source edits apply without rebuilding the images. The
repository's `node_modules` directories are kept in named Docker volumes so host-installed
packages do not overwrite the Linux packages inside the containers. Run `pnpm install` on
the host separately for host-side commands; the named volumes only replace those
directories inside the containers. Stop host `pnpm dev` first because the container stack
uses ports `3000` and `5173`.

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`
- Swagger UI: `http://localhost:3000/api/docs`
- Event catalogue: `http://localhost:3000/api/events`
- PostgreSQL: `localhost:5432`

After changing a lockfile or `package.json`, rebuild with `--build` and restart:

```bash
docker compose --profile app up -d --build
```

## Terraform

- `infra/terraform/environments/production` — the full assignment proposal (VPC, ALB,
  ECS Fargate, ECR, RDS, S3/CloudFront, IAM, Secrets Manager, CloudWatch). Plan/validate
  only; never applied.
- `infra/terraform/environments/free-account` — a separate single-EC2 sandbox with Docker
  bootstrap and an optional AWS Budget. It has no ALB, NAT, ECS, RDS, or CloudFront and is
  **not a guarantee of zero cost**.

See [`infra/terraform/README.md`](infra/terraform/README.md) and the
[`free-account` README](infra/terraform/environments/free-account/README.md). Both
environments validated with `terraform fmt` and `terraform validate`; neither was planned
or applied.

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
pnpm test:double-booking # requires the API and Docker Compose PostgreSQL
pnpm migrate             # requires the explicit guard values
pnpm seed                # requires ALLOW_DB_SEED=true and DATABASE_URL
```

Common TypeORM commands:

```bash
pnpm --filter @techkraft/api migration:show
pnpm --filter @techkraft/api migration:create src/database/migrations/Name
pnpm --filter @techkraft/api migration:generate src/database/migrations/Name
```

Use `pnpm migrate` rather than `migration:run` for local migrations so the expand-only
guard is applied.

## Booking API examples

```bash
curl 'http://localhost:3000/api/events'

curl -X POST 'http://localhost:3000/api/bookings' \
  -H 'Content-Type: application/json' \
  -d '{
    "eventId": "11111111-1111-4111-8111-111111111111",
    "ticketTypeId": "22222222-2222-4222-8222-111111111111",
    "quantity": 1,
    "idempotencyKey": "example-booking-key",
    "customer": {
      "name": "Demo Customer",
      "email": "demo@example.com",
      "sessionId": "demo-browser-session"
    }
  }'

curl 'http://localhost:3000/api/bookings?sessionId=demo-browser-session'
```

The seeded UUIDs above are local fixtures. The response reports the actual server result,
including `remainingSeats` and whether the request was replayed.

## Known local limitations

- The schema still uses an integer `bookings.unit_price`; the service stores minor units.
  Changing the column type is a separate human-owned migration decision.
- No browser E2E test was run in this pass because no desktop browser was connected to the
  session.
- `pnpm test:double-booking` expects the API to be reachable and PostgreSQL to be running
  through the Docker Compose `postgres` service. It is a local correctness check, not a
  load test.
- Terraform has not been planned or applied. No AWS resources exist. The free-account
  sandbox avoids ALB/NAT/ECS/RDS/CloudFront but is still not guaranteed to be zero-cost;
  free-tier eligibility depends on the account, region, and time.
- No GitHub Actions run, benchmark, deployment, or production-readiness evidence exists.

## Documentation

- [Progress log](PROGRESS.md)
- [AI usage](docs/AI_USAGE.md)
- [Human implementation guide](docs/HUMAN_IMPLEMENTATION.md)
- [Performance-critical path](docs/PERFORMANCE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Architecture overview](docs/architecture/overview.md)
- [ADR index](docs/decisions/README.md)
- [Terraform scaffold](infra/terraform/README.md)
