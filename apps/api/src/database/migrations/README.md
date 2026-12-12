# TypeORM migrations

The initial table migration is present and applied locally:

```text
1797083329999-create-table.ts
```

The schema itself is owned by Nimesh. Generate future migrations from reviewed entity
changes and keep them expand-compatible until a human approves a contract phase.

## Commands

Run these from the repository root with `DATABASE_URL` set:

```bash
pnpm --filter @techkraft/api migration:show
pnpm --filter @techkraft/api migration:create src/database/migrations/Name
pnpm --filter @techkraft/api migration:generate src/database/migrations/Name
```

Use the guarded runner for an approved expand migration:

```bash
ALLOW_DB_MIGRATIONS=true MIGRATION_KIND=expand \
  DATABASE_URL=postgresql://booking:booking_local_only@localhost:5432/booking \
  pnpm migrate
```

`scripts/migrate.sh` fails closed unless the explicit environment variables are set. Do not
add contract or destructive DDL without a human-approved plan. See
[docs/HUMAN_IMPLEMENTATION.md](../../../../../docs/HUMAN_IMPLEMENTATION.md) and
[ADR 0011](../../../../../docs/decisions/0011-database-migrations.md).
