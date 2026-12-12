#!/usr/bin/env bash
set -euo pipefail

# Migration runner guard.
#
# TypeORM is configured as the migration runner at Nimesh's request (2026-12-12).
# Schema design, expand/contract compatibility, approval, and rollback policy remain
# human-owned. This script only permits explicitly approved expand migrations.
#
# Usage (from repository root):
#   ALLOW_DB_MIGRATIONS=true MIGRATION_KIND=expand \
#     DATABASE_URL=postgresql://... pnpm migrate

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
# TODO: Approve the expand/contract compatibility, approval, and rollback policy before
# the first production migration. Do not add destructive DDL here.
# #nimesh_end_here

pnpm --filter @techkraft/api migration:run
