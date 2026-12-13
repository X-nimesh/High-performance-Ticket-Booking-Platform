#!/usr/bin/env bash
set -euo pipefail

# Demo data seeder guard.
#
# TypeORM has no first-class seed command, so the API uses a small DataSource script.
# Schema and inventory decisions remain human-owned. This script only inserts the fixed
# demo events and ticket types defined in apps/api/src/database/seeds/seed.ts.
#
# Usage (from repository root):
#   ALLOW_DB_SEED=true DATABASE_URL=postgresql://... pnpm seed

if [[ "${ALLOW_DB_SEED:-false}" != "true" ]]; then
  echo "Refusing to seed: set ALLOW_DB_SEED=true explicitly." >&2
  exit 1
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is required." >&2
  exit 1
fi

echo "Seeding demo data (database configured via DATABASE_URL, value not printed)"

pnpm --filter @techkraft/api seed
