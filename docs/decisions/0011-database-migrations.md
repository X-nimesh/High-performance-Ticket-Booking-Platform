# ADR 0011: Database migrations and compatibility

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision and implementation)
- **Supersedes:** none

## Context

The initial domain schema exists, and a local booking transaction now runs against it. The
production compatibility policy is still open. Rolling ECS deployments create a window
where old and new application versions may run against the same database, so schema changes
must be compatible with both versions or be sequenced explicitly. Nimesh selected TypeORM
as the migration runner; the production schema and compatibility policy remain
human-owned.

## Requirements

- No destructive or contract migration without explicit human approval.
- TypeORM is the selected migration tool. AI may scaffold its data source and guarded
  runner; the compatibility strategy, approval, and rollback policy remain human-owned.
- Migrations must be idempotent enough to survive a retried workflow.
- The pipeline must fail closed unless explicitly approved.
- Expand/contract sequencing must be documented before first production use.
- Rollback must not depend on reversing an unsafe schema change.
- Migration credentials and database connections must not be printed.

## Alternatives considered

1. **TypeORM migrations (selected by Nimesh, 2026-12-12).** Keeps database access and
   migration tooling in the existing NestJS/TypeScript stack; still requires explicit
   compatibility discipline and review of generated SQL.
2. **node-pg-migrate with SQL/TS migrations and an expand/contract process.**
   Lightweight and fits the Node stack; requires a separate migration convention.
3. **Prisma Migrate.** Strong schema workflow, but couples the domain model to Prisma and
   may generate destructive changes.
4. **Flyway.** Mature SQL migration runner; adds a JVM/CLI dependency in CI.
5. **Manual SQL run by an operator.** Maximum control, minimum repeatability.
6. **Automatic schema sync.** Rejected: unsafe for production and can drop data.

## Position of the AI-generated scaffold

- A TypeORM `DataSource` is configured for the Nest runtime and the TypeORM CLI.
- Runtime `synchronize` and `migrationsRun` are both disabled. Migrations are explicit.
- The users, events, ticket types, and bookings entities and the initial migration are
  user-owned `//no-ai` files.
- `scripts/migrate.sh` requires `ALLOW_DB_MIGRATIONS=true`, requires
  `MIGRATION_KIND=expand`, requires `DATABASE_URL`, and then invokes the TypeORM runner.
  It contains a `#nimesh_here` marker for the remaining compatibility/approval policy.
- `migration:show` and the guarded runner were validated locally. The initial migration
  created the domain tables and the `typeorm_migrations` bookkeeping table.
- The deployment workflow runs migrations only when manually requested, resolves
  credentials from Secrets Manager, and never runs contract/destructive migrations.
- The ECS circuit breaker can roll back application code, but it cannot undo a schema
  change. That risk is documented, not solved.

## Decision (reserved for Nimesh)

**Tool selected:** TypeORM, on Nimesh's request (2026-12-12).

**Reserved:** expand/contract compatibility strategy, migration approval process, drift
detection, and rollback policy.

## Rationale (reserved for Nimesh)

**Reserved.** Record how expand/contract will be sequenced, how migrations are tested, and
which changes are forbidden during a rolling deployment.

## Consequences

- Deployments with `run_migrations=true` invoke a real TypeORM runner.
- A failed migration does not automatically roll back the database.
- Future schema migrations must be reviewed against the booking transaction design.
- Migration history exists locally; drift detection and production migration execution
  remain unverified.

## References

- `scripts/migrate.sh`
- `.github/workflows/deploy.yml`
- [Deployment](../DEPLOYMENT.md)
- [Human implementation guide](../HUMAN_IMPLEMENTATION.md)
