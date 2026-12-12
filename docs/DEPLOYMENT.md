# Deployment

## Environments

| Environment                             | How it runs                              | Required for normal development |
| --------------------------------------- | ---------------------------------------- | ------------------------------- |
| Local dev                               | pnpm processes + PostgreSQL container    | Yes for API readiness           |
| Local Compose (`app`)                   | API, frontend, PostgreSQL containers     | No                              |
| Local monitoring (`app` + `monitoring`) | Adds Prometheus, Grafana, OTel Collector | No                              |
| Proposed AWS production                 | Terraform + GitHub Actions               | Not applied                     |

Nothing in this document has been deployed to AWS. Terraform was formatted, initialized
without a backend, and validated locally. API and frontend Docker images were built
successfully and the full Compose application plus monitoring stack was started and
health-checked. See [AI_USAGE.md](AI_USAGE.md) for the dated evidence.

## Prerequisites

- Node.js >= 20.11 (authoring environment: Node 24)
- pnpm 11
- PostgreSQL 16 (local container or external)
- Docker Desktop for Compose/image workflows (optional)
- Terraform >= 1.6 for validation (optional)
- Grafana k6 for load tests (optional)
- AWS CLI v2, an AWS account, and a GitHub environment for the proposed production path

## Local development

```bash
cp .env.example .env
pnpm install
docker compose --profile app up -d postgres
pnpm dev
```

Services:

| Service   | URL                                          |
| --------- | -------------------------------------------- |
| Frontend  | http://localhost:5173                        |
| API       | http://localhost:3000                        |
| Liveness  | http://localhost:3000/api/health/live        |
| Readiness | http://localhost:3000/api/health/ready       |
| Metrics   | http://localhost:3000/api/metrics (internal) |

If PostgreSQL is not on `localhost:5432`, edit `DATABASE_URL`. The API starts without a
domain schema; readiness only requires `SELECT 1`.

## Full local stack

```bash
# Application containers
docker compose --profile app up -d --build

# Application + monitoring + tracing
pnpm monitoring:up

# Stop all
pnpm monitoring:down
```

| Service          | URL                                                  | Notes                     |
| ---------------- | ---------------------------------------------------- | ------------------------- |
| Frontend (nginx) | http://localhost:8080                                | Proxies `/api` to backend |
| API              | http://localhost:3000                                | Metrics at `/api/metrics` |
| Prometheus       | http://localhost:9090                                | Scrapes `backend:3000`    |
| Grafana          | http://localhost:3001 (override with `GRAFANA_PORT`) | Local admin password      |
| OTLP HTTP/gRPC   | 4318 / 4317                                          | Collector receivers       |

The normal workflow must not require Prometheus, Grafana, or the collector.

## Configuration

Configuration is environment-driven; see `.env.example`. Important groups:

| Group      | Variables                                                       | Ownership                              |
| ---------- | --------------------------------------------------------------- | -------------------------------------- |
| Runtime    | `NODE_ENV`, `PORT`, `LOG_LEVEL`, `CORS_ORIGIN`                  | Scaffold defaults, review              |
| Database   | `DATABASE_URL`, `DB_POOL_MAX`, timeouts                         | Values provisional; policy human-owned |
| Protection | `REQUEST_TIMEOUT_MS`, `MAX_CONCURRENT_REQUESTS`, `RATE_LIMIT_*` | Provisional                            |
| Metrics    | `METRICS_ENABLED`, `METRICS_AUTH_TOKEN`                         | Token optional                         |
| Tracing    | `OTEL_ENABLED`, `OTEL_EXPORTER_OTLP_ENDPOINT`                   | Disabled by default                    |
| Frontend   | `VITE_API_BASE_URL`                                             | Build-time                             |

Never commit `.env`, `terraform.tfvars`, state, credentials, or tokens. The metrics bearer
token is optional locally; in AWS the endpoint is blocked at the ALB regardless.

## Database schema and migrations

TypeORM is configured as the runtime data source and the migration runner. No inventory
or booking schema or domain migration is included. Runtime schema synchronisation and
automatic migration execution are disabled.

`scripts/migrate.sh`:

- refuses to run unless `ALLOW_DB_MIGRATIONS=true`;
- refuses anything except `MIGRATION_KIND=expand`;
- requires `DATABASE_URL`;
- invokes `pnpm --filter @techkraft/api migration:run`.

`migration:show` and the guarded runner were validated against local PostgreSQL. They
created the `typeorm_migrations` bookkeeping table only. The expand/contract compatibility
strategy, approval, drift detection, and rollback policy are still reserved for Nimesh.
See [ADR 0011](decisions/0011-database-migrations.md). Never run destructive/contract
migrations during a rolling deployment or from an incident runbook without approval.

## Continuous integration

### Pull request validation (`.github/workflows/pr.yml`)

- installs from the lockfile;
- lints, type-checks, runs unit tests;
- starts a PostgreSQL 16 service and runs integration tests;
- builds API and web;
- runs `terraform fmt -check`, `init -backend=false`, and `validate`.

The workflow is designed but has not been executed against GitHub in this environment.

### Container build and scan (`.github/workflows/container.yml`)

- builds `techkraft-booking-api:sha-<commit>`;
- runs Trivy filesystem/secret/config scan and image vulnerability scan;
- fails on high/critical findings with a fix available.

No image scan result has been produced locally.

## Proposed production deployment

### Preconditions (human-owned)

1. Review and apply Terraform in an AWS account. **This repository never does this.**
2. Configure remote Terraform state and locking.
3. Provide TLS certificates and DNS.
4. Create the GitHub `production` environment with required reviewers.
5. Create repository/environment variables in GitHub:

| Variable                     | Purpose                                |
| ---------------------------- | -------------------------------------- |
| `AWS_REGION`                 | Target region                          |
| `AWS_DEPLOY_ROLE_ARN`        | OIDC deploy role ARN                   |
| `ECR_REPOSITORY`             | API repository name                    |
| `ECS_CLUSTER`                | ECS cluster name                       |
| `ECS_SERVICE`                | ECS service name                       |
| `ECS_TASK_DEFINITION`        | Task definition family                 |
| `FRONTEND_BUCKET`            | S3 bucket name                         |
| `CLOUDFRONT_DISTRIBUTION_ID` | Frontend distribution                  |
| `API_BASE_URL`               | Public API base URL for health checks  |
| `DB_SECRET_ARN`              | RDS-managed Secrets Manager secret ARN |

6. Confirm the OIDC subject restriction matches the repository and environment.
7. Decide whether migrations may run and which expand migrations are safe.

### Manual deployment flow (`.github/workflows/deploy.yml`)

The workflow is **manual only** and requires `confirm_deploy=true`.

1. **verify** — reruns install, lint, type-check, unit/integration tests, and builds.
2. **build-and-push** — assumes the OIDC role, logs in to ECR, builds and pushes the
   immutable `sha-<commit>` image.
3. **migrate** (optional) — resolves the RDS secret, sets `MIGRATION_KIND=expand`, and
   runs the guarded TypeORM migration runner. It fails closed unless explicitly approved.
4. **deploy-api** — renders a new task definition with the image, updates the ECS service,
   waits for stability, then polls `/api/health/ready` for up to 5 minutes.
5. **deploy-frontend** — builds with `VITE_API_BASE_URL`, syncs to S3, invalidates
   CloudFront.

The ECS circuit breaker rolls back the task definition if the deployment fails. Database
changes are **not** automatically reversible. The workflow exits non-zero after failed
health verification; the circuit breaker handles application rollback.

### Deployment order and compatibility

For a rolling deployment, the schema must support both the old and new application
versions during the overlap. The expand/contract sequence is a human decision. At minimum:

1. Apply backward-compatible (expand) schema changes.
2. Deploy application code that can read/write both shapes.
3. Backfill and verify.
4. Remove the old shape only in a later, approved contract migration.

Never assume the ECS rollback also reverts the database.

## Rollback

| Layer          | Mechanism                                      | Limits                            |
| -------------- | ---------------------------------------------- | --------------------------------- |
| API task       | ECS circuit breaker / previous task definition | Does not revert schema            |
| Frontend       | Redeploy previous `dist` or restore S3 version | Bucket versioning is not enabled  |
| Database       | Restore/PITR (human decision)                  | Data loss window and downtime     |
| Infrastructure | Terraform revert (human decision)              | State and destructive-change risk |

Rollback criteria, approval, and canary policy are reserved for Nimesh. See
[runbook: failed deployment](runbooks/failed-deployment.md) and
[ADR 0012](decisions/0012-ci-cd-and-rollback.md).

## Security notes

- Metrics are internal-only; the ALB returns `403` for `/api/metrics*`.
- Pino redacts authorization, cookies, idempotency keys, and payment-like fields.
- The app task role is intentionally empty; add only required permissions.
- Secrets are injected from Secrets Manager; do not print them in CI.
- The default ALB is HTTP-only unless a certificate ARN is supplied. This is not a
  production TLS decision.
- WAF, Shield, VPC endpoints, and egress restrictions are not implemented.
- Grafana anonymous viewer access is local-only.
- No authentication/authorization for bookings is implemented; that is a human decision.

## Verification checklist (run what is available)

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
DATABASE_URL=postgresql://booking:booking_local_only@localhost:5432/booking pnpm test:integration
pnpm build
terraform -chdir=infra/terraform/environments/production fmt -check -recursive
terraform -chdir=infra/terraform/environments/production init -backend=false
terraform -chdir=infra/terraform/environments/production validate
docker compose config
```

Do not claim a command passed unless it was actually run. Record results in
[AI_USAGE.md](AI_USAGE.md).

## Known limitations

- No AWS plan, apply, deployment, or rollback has occurred.
- No GitHub Actions run has occurred.
- API and frontend images build, and the full Compose stack was validated locally; no
  vulnerability scan or production image was produced.
- k6 was run only through Docker for short smoke workloads; no sustained benchmark exists.
- TypeORM migration runner configured, but no domain schema, production migration, or
  production data exists.
- No Alertmanager/paging, WAF, durable trace backend, or remote state.
- No canary/blue-green strategy.
- The booking engine returns `501`.

## Reserved decisions

- AWS account/region/state strategy and whether to deploy at all.
- TLS/DNS/domain ownership.
- Sizing, scaling, database capacity, cost, and recovery targets.
- Migration compatibility strategy, approval, drift detection, and rollback. TypeORM is
  selected as the tool at Nimesh's request.
- Canary/blue-green, approval gates, and rollback policy.
- Alert routing and on-call.

## References

- [Architecture](architecture/overview.md)
- [Proposed AWS](architecture/aws-proposed.md)
- [Reliability](RELIABILITY.md)
- [ADR 0011](decisions/0011-database-migrations.md), [ADR 0012](decisions/0012-ci-cd-and-rollback.md)
- [Terraform README](../infra/terraform/README.md)
- [Monitoring README](../infra/monitoring/README.md)
