# Deployment

## Local development

```bash
pnpm install
cp .env.example .env
docker compose --profile app up -d postgres
ALLOW_DB_MIGRATIONS=true MIGRATION_KIND=expand pnpm migrate
pnpm dev
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`
- PostgreSQL: `localhost:5432`

Run the whole local stack in containers:

```bash
docker compose --profile app up -d --build
```

- Frontend: `http://localhost:8080`
- API: `http://localhost:3000`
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

## CI

- `.github/workflows/pr.yml` installs from the lockfile, lints, type-checks, runs unit
  tests, applies migrations, runs PostgreSQL integration tests, builds both apps, and
  validates Terraform.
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
