# Ticket Booking Platform

Production-oriented scaffold for the TechKraft Senior Software Engineer assignment.
The project demonstrates transactional booking boundaries, observability, reliability
controls, CI/CD, and proposed AWS infrastructure without implementing the human-owned
booking engine.

> **Status:** the frontend booking console, API transport, observability, and proposed
> infrastructure are in place. The booking endpoint is intentionally unimplemented and
> returns `501`. The human owner must add the schema, transaction, concurrency control,
> idempotency, correctness tests, and business metric recording. See
> [docs/HUMAN_IMPLEMENTATION.md](docs/HUMAN_IMPLEMENTATION.md) and
> [PROGRESS.md](PROGRESS.md).

## Stack

- NestJS 11 + Fastify 5
- React 19 + Vite
- PostgreSQL 16
- TypeORM (runtime DataSource and guarded migrations)
- pnpm workspaces
- Grafana k6
- Prometheus, Grafana, OpenTelemetry
- Terraform (AWS provider 5.x)

## Repository layout

```text
apps/api                     NestJS API
apps/web                     React booking console (real API responses, no fake data)
load/k6                      k6 workloads
infra/monitoring             Prometheus, Grafana, OpenTelemetry Collector
infra/terraform              Proposed AWS modules and production environment
docs                         Architecture, ADRs, runbooks, SLOs, deployment
.github/workflows            PR validation, image scan, gated deployment
scripts                      Monitoring, load, migration guards
PROGRESS.md                  Running progress and verification log
HANDOFF.md                   Handoff context for the next AI agent or reviewer
```

### API source layout

Feature code lives under `apps/api/src/modules`; cross-cutting infrastructure stays at
the `src` root so the module tree stays easy to scan.

```text
apps/api/src/
├── modules/
│   ├── bookings/            Booking transport shell and human-owned booking boundary
│   └── health/              Liveness and database-backed readiness
├── config/                  Environment configuration
├── database/                TypeORM DataSource, pool wrapper, migrations, shared entities
├── observability/           Pino, Prometheus, OpenTelemetry, business metric interfaces
├── reliability/             Timeout, backpressure, and rate-limit hooks
├── app.module.ts
├── configure-application.ts
└── main.ts
```

Add new domains such as `users` under `modules/` once their human-owned schema and
contract exist. Do not put shared infrastructure inside a feature module. See
[apps/api/src/modules/README.md](apps/api/src/modules/README.md) for the module rules.

## Quick start (no Docker required for the API except PostgreSQL)

```bash
cp .env.example .env
pnpm install
docker compose --profile app up -d postgres
pnpm dev
```

- Frontend: http://localhost:5173
- API: http://localhost:3000
- Readiness: http://localhost:3000/api/health/ready
- Metrics: http://localhost:3000/api/metrics (treat as internal)

If PostgreSQL is not on `localhost:5432`, edit `DATABASE_URL` in `.env`.

TypeORM is configured but does not run migrations at API startup. The inventory and
booking schema is still human-owned. After a migration is reviewed and approved, run it
through the guarded runner:

```bash
ALLOW_DB_MIGRATIONS=true MIGRATION_KIND=expand \
  DATABASE_URL=postgresql://booking:booking_local_only@localhost:5432/booking \
  pnpm migrate
```

`pnpm --filter @techkraft/api migration:show` reports pending migrations. TypeORM
auto-discovers `*.entity.ts` files; `*.model.ts` files must be registered explicitly. See
[apps/api/src/database/migrations/README.md](apps/api/src/database/migrations/README.md).

## Frontend console

The React app at `http://localhost:5173` is a working console, not a mock booking flow:

- Live readiness panel backed by `/api/health/ready` (30-second refresh).
- Browser-session customer step that captures name and email before the booking form.
  Details are stored in `sessionStorage` and sent in the booking payload; they are not
  authentication and are not persisted by the API.
- Booking form for event ID, ticket type ID, quantity, and an idempotency key.
- Real request/response inspector with status, latency, request ID, body, and payload.
- Session-only attempt history.
- Explicit rendering of the current `501`, validation errors, conflicts, rate limits, and
  network failures. The UI never simulates a successful booking.
- No invented events, inventory, prices, or availability.

The Compose frontend image at `http://localhost:8080` serves the same build behind nginx.

## Verification

```bash
pnpm lint
pnpm typecheck
pnpm test
DATABASE_URL=postgresql://booking:booking_local_only@localhost:5432/booking pnpm test:integration
pnpm build
```

Terraform is optional and must not be applied by this scaffold:

```bash
terraform -chdir=infra/terraform/environments/production init -backend=false
terraform -chdir=infra/terraform/environments/production validate
```

## Docker Compose profiles

The normal development workflow does not require observability or the full application
stack.

```bash
# Application only
docker compose --profile app up -d

# Application + monitoring (tracing enabled)
pnpm monitoring:up

# Stop everything
pnpm monitoring:down
```

| Service    | URL                   | Notes                                                                            |
| ---------- | --------------------- | -------------------------------------------------------------------------------- |
| Frontend   | http://localhost:8080 | nginx, proxies `/api` to backend                                                 |
| API        | http://localhost:3000 | Pino + Prometheus endpoint                                                       |
| Prometheus | http://localhost:9090 | Scrapes `backend:3000`                                                           |
| Grafana    | http://localhost:3001 | Override with `GRAFANA_PORT`; local admin password from `GRAFANA_ADMIN_PASSWORD` |
| OTLP HTTP  | http://localhost:4318 | Collector receiver                                                               |
| OTLP gRPC  | http://localhost:4317 | Collector receiver                                                               |

## Load testing

Grafana k6 is required.

```bash
pnpm load:dashboard   # booking workload + k6 web dashboard
pnpm load:single      # one API instance, writes summary + environment record
pnpm load:multi       # two API instances sharing PostgreSQL
```

Until bookings are implemented, `POST /api/bookings` returns `501`. Those results do
not measure booking throughput. See [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

## Documentation

- [Progress log](PROGRESS.md)
- [AI handoff](HANDOFF.md)
- [Architecture](docs/architecture/overview.md)
- [SLOs](docs/SLO.md)
- [Reliability](docs/RELIABILITY.md)
- [Scalability](docs/SCALABILITY.md)
- [Performance](docs/PERFORMANCE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [ADRs](docs/decisions/README.md)
- [Runbooks](docs/runbooks/README.md)
- [AI usage](docs/AI_USAGE.md)
- [Frontend verification evidence](docs/evidence/README.md)
- [Human implementation guide](docs/HUMAN_IMPLEMENTATION.md)

## Verification status

See [docs/AI_USAGE.md](docs/AI_USAGE.md) and [PROGRESS.md](PROGRESS.md) for the full,
dated verification record. Locally, lint, type-check, unit tests, PostgreSQL integration
tests, builds, Docker image builds, the Compose monitoring stack, Prometheus rules, all
dashboard PromQL expressions, and the React console build were verified. The frontend
form exercises the real API and reports the real `501`; it does not simulate success.
k6 was run only for short smoke workloads; the booking endpoint still returns `501`.
Nothing has been deployed to AWS. Terraform has been formatted and validated locally with
`init -backend=false`; it has not been planned against an account or applied.
