# TypeORM entities

AI-owned code declares no inventory or booking entity here. Files marked `//no-ai` are
Nimesh's work and must not be edited by AI assistance.

The schema, constraints, relationships, and concurrency model are reserved for Nimesh.
When the domain is approved, add entities with explicit table/column names and generate
migrations for review. The DataSource auto-discovers `*.entity.ts` files. If you prefer a
`*.model.ts` name, register it explicitly with `TypeOrmModule.forFeature` or rename it.
Classes without an `@Entity` decorator are ignored by TypeORM. Runtime schema
synchronisation is disabled.
