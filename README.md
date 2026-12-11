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
```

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
- [Architecture](docs/architecture/overview.md)
- [SLOs](docs/SLO.md)
- [Reliability](docs/RELIABILITY.md)
- [Scalability](docs/SCALABILITY.md)
- [Performance](docs/PERFORMANCE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [ADRs](docs/decisions/README.md)
- [Runbooks](docs/runbooks/README.md)
- [AI usage](docs/AI_USAGE.md)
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
