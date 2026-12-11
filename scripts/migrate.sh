#!/usr/bin/env bash
set -euo pipefail

# Migration runner guard.
#
# The migration tool and compatibility strategy are human-owned decisions. This script
# fails closed rather than inventing a migration policy. It refuses destructive or
# contract migrations and requires explicit opt-in.
#
# To use it, Nimesh should add the chosen migration runner at the marked location.

if [[ "${ALLOW_DB_MIGRATIONS:-false}" != "true" ]]; then
  echo "Refusing to run migrations: set ALLOW_DB_MIGRATIONS=true explicitly." >&2
  exit 1
fi

if [[ "${MIGRATION_KIND:-}" != "expand" ]]; then
  echo "Refusing to run migrations: only MIGRATION_KIND=expand is permitted in this scaffold." >&2
  echo "Contract/destructive migrations require a separate human-approved plan." >&2
  exit 1
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is required." >&2
  exit 1
fi

echo "Migration mode: expand-only"
echo "Database: configured via DATABASE_URL (value not printed)"

# #nimesh_here
# TODO: Select and configure the migration tool (for example node-pg-migrate,
# Prisma Migrate, or Flyway) and the expand/contract compatibility strategy.
# Do not add destructive DDL here.
# #nimesh_end_here

echo "No migration runner is configured in this AI-generated scaffold." >&2
echo "Failing closed. See docs/DEPLOYMENT.md and docs/HUMAN_IMPLEMENTATION.md." >&2
exit 1
