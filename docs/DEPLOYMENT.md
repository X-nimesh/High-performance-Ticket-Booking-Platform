# Deployment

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

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`
- Swagger UI: `http://localhost:3000/api/docs`
- Event catalogue: `http://localhost:3000/api/events`
- Session bookings: `http://localhost:3000/api/bookings?sessionId=...`
- PostgreSQL: `localhost:5432`

The frontend event and ticket-type selectors use `GET /api/events`. Run the guarded seeder
before expecting demo options; the seeded rows are local fixtures, not real inventory or
pricing. Bookings are written through `POST /api/bookings` in a transaction that locks the
selected ticket type row. The session ID is not authentication.

Run the whole local stack in containers with live reload:

```bash
pnpm dev:docker
```

or:

```bash
docker compose --profile app up --build
```

The containers bind-mount the repository for Nest watch mode and Vite HMR. Dependency
directories are kept in named volumes so the container uses Linux packages rather than the
host's `node_modules`. After changing `package.json` or the lockfile, rebuild or restart the
affected services so the container reinstalls packages into its named volume.

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`
- Swagger UI: `http://localhost:3000/api/docs`
- Event catalogue: `http://localhost:3000/api/events`
- Readiness: `http://localhost:3000/api/health/ready`

The normal workflow does not require any monitoring stack. The API prints one console line
per request with method, path, status, and duration.

## Environment

Use `.env.example` as the local template. Never commit `.env`, `terraform.tfvars`, state
files, credentials, or secrets.

The API reads:

- `PORT`
- `CORS_ORIGIN`
- `DATABASE_URL` (or `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USER` / `DB_PASSWORD`)
- `DB_POOL_MAX`

## Migrations

TypeORM migrations are explicit and never run at API startup.

```bash
ALLOW_DB_MIGRATIONS=true MIGRATION_KIND=expand pnpm migrate
pnpm --filter @techkraft/api migration:show
```

`scripts/migrate.sh` refuses to run without both guard values. It only permits expand
migrations. Contract/destructive changes need a separate human-approved plan.

## Demo seed data

`pnpm seed` runs `apps/api/src/database/seeds/seed.ts` through a small TypeORM
`DataSource`. TypeORM does not provide a built-in seed command, so the script uses
parameterised SQL rather than relying on the application entity graph.

```bash
set -a; source .env; set +a
ALLOW_DB_SEED=true pnpm seed
```

The seeder inserts two local demo events and three ticket types with fixed UUIDs. It is
idempotent and does not seed bookings. Re-running it updates event/ticket descriptions and
prices but deliberately leaves `total_seats` and `available_seats` unchanged. These rows
are local fixtures, not real inventory or pricing data. Do not run the seeder against a
production database.

## CI

- `.github/workflows/pr.yml` installs from the lockfile, lints, type-checks, runs unit
  tests, applies migrations, runs PostgreSQL integration tests (including the concurrent
  last-seat booking test), builds both apps, and validates Terraform.
- `.github/workflows/container.yml` builds and scans the API image.
- `.github/workflows/deploy.yml` is manual only. It uses GitHub OIDC, publishes an
  immutable image, optionally runs expand-compatible migrations, updates the ECS task
  definition, waits for stability, verifies `/api/health/ready`, and deploys the frontend
  to S3/CloudFront.

None of the workflows has been executed in GitHub. No production deployment exists.

## AWS proposal

`infra/terraform` contains a proposed deployment:

- VPC across multiple AZs
- Public ALB
- Private ECS Fargate service
- ECR
- Private Multi-AZ-capable RDS PostgreSQL
- Private S3 frontend bucket with CloudFront and OAC
- Least-privilege security groups
- IAM execution/task roles and GitHub OIDC role
- Secrets Manager
- CloudWatch logs
- Configurable autoscaling and health checks

This is a scaffold. It has not been planned against an account or applied. Sizing,
capacity, recovery targets, migration policy, canary strategy, approval, and rollback
policy remain human decisions.

### Free-account sandbox

`infra/terraform/environments/free-account` is a separate, intentionally minimal sandbox
for an AWS account with free-tier constraints. It creates one public subnet, one EC2
instance, an SSM-enabled instance role, Docker bootstrap user data, and an optional AWS
Budget alert. It does not create an ALB, NAT Gateway, ECS Fargate, RDS, CloudFront, or S3.

This is **not** the production architecture and **not a guarantee of zero cost**.
Free-tier eligibility depends on the account, region, and time since account creation.
The API, web, and PostgreSQL are expected to run through a Docker Compose file on the
instance. The sandbox has no managed database, TLS, backups, WAF, or high availability.

```bash
cd infra/terraform/environments/free-account
cp terraform.tfvars.example terraform.tfvars
terraform init -backend=false
terraform validate
terraform plan
```

Do not apply until the plan, security groups, budget, and free-tier status have been
reviewed. No plan or apply was run while creating the sandbox.

Swagger is served by the API at `/api/docs`. If the ALB forwards that path, the docs are
reachable in the deployed environment. Decide whether to keep, protect, or disable the docs
route before exposing the service publicly; this repository does not make that decision.

```bash
terraform -chdir=infra/terraform/environments/production init -backend=false
terraform -chdir=infra/terraform/environments/production validate
```

Do not run `terraform apply` until the human owner has reviewed state, security, TLS,
secrets, database capacity, recovery, cost, and scaling.

## Rollback

The deployment example relies on the ECS deployment circuit breaker for automatic rollback
when a new task set fails health checks. The GitHub `production` environment should require
reviewers. The final canary, approval, and rollback policy is reserved for Nimesh.

No rollback drill, canary deployment, or production migration has been run.
