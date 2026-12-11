# ADR 0011: Database migrations and compatibility

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision and implementation)
- **Supersedes:** none

## Context

The booking schema does not exist yet, and the deployment workflow must not invent a
migration tool or a destructive migration policy. Rolling ECS deployments create a window
where old and new application versions may run against the same database. Schema changes
must therefore be compatible with both versions or be sequenced explicitly.

## Requirements

- No destructive or contract migration without explicit human approval.
- No migration tool, compatibility strategy, or rollback policy chosen by AI.
- Migrations must be idempotent enough to survive a retried workflow.
- The pipeline must fail closed when no runner is configured.
- Expand/contract sequencing must be documented before first production use.
- Rollback must not depend on reversing an unsafe schema change.
- Migration credentials and database connections must not be printed.

## Alternatives considered

1. **node-pg-migrate with SQL/TS migrations and an expand/contract process.**
   Lightweight and fits the Node stack; requires a compatibility discipline.
2. **Prisma Migrate.** Strong schema workflow, but couples the domain model to Prisma and
   may generate destructive changes.
3. **Flyway.** Mature SQL migration runner; adds a JVM/CLI dependency in CI.
4. **Manual SQL run by an operator.** Maximum control, minimum repeatability.
5. **Automatic schema sync.** Rejected: unsafe for production and can drop data.

## Position of the AI-generated scaffold

- No schema or migration files are declared.
- `scripts/migrate.sh` requires `ALLOW_DB_MIGRATIONS=true`, requires
  `MIGRATION_KIND=expand`, requires `DATABASE_URL`, then intentionally exits non-zero
  because no runner is configured. It contains a `#nimesh_here` marker.
- The deployment workflow runs migrations only when manually requested, resolves
  credentials from Secrets Manager, and never runs contract/destructive migrations.
- The ECS circuit breaker can roll back application code, but it cannot undo a schema
  change. That risk is documented, not solved.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must choose the migration tool, compatibility strategy, approval
process, and rollback policy.

## Rationale (reserved for Nimesh)

**Reserved.** Record how expand/contract will be sequenced, how migrations are tested,
and which changes are forbidden during a rolling deployment.

## Consequences

- Deployments with `run_migrations=true` fail until the runner is implemented.
- A failed migration does not automatically roll back the database.
- The first schema migration must be reviewed against the booking transaction design.
- Migration history and drift detection remain unverified.

## References

- `scripts/migrate.sh`
- `.github/workflows/deploy.yml`
- [Deployment](../DEPLOYMENT.md)
- [Human implementation guide](../HUMAN_IMPLEMENTATION.md)
