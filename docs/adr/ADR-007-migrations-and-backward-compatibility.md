# ADR-007: Dual-Lineage Migrations & Backward Compatibility

## Architectural Law

Database evolution MUST protect live self-hosted and cloud installations across rolling deployments through two strictly separated, append-only Drizzle migration lineages:

1. **Separate lineages**:
   - Kaneo `public` schema migrations live exclusively in `apps/api/drizzle/` (generated via `pnpm --filter @kaneo/api db:generate`).
   - Quills `quills` schema migrations live exclusively in `apps/api/drizzle/quills/` (generated via `pnpm --filter @kaneo/api db:generate:quills`).
   - The two histories, journals (`meta/_journal.json`), and snapshots MUST NEVER be merged.
2. **Immutable history**: Applied SQL files and journal entries MUST NEVER be edited, deleted, reordered, or replaced. Every fix is a new forward migration.
3. **Expand-only rolling-deployment safety**: New migrations MUST be backward-compatible with the previous running API image. `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, `ALTER COLUMN ... TYPE`, `RENAME COLUMN`, `RENAME TO`, and `ADD COLUMN ... NOT NULL` without `DEFAULT` are forbidden in expand releases. Delayed contract migrations (shipped only after code stops reading a column/table) require an explicit `-- expand-contract: allow-contract` marker and reviewed rollback plan.
4. **Security & Quills manifest integrity**: New migrations MUST NEVER contain `DROP ... CASCADE`, `DISABLE ROW LEVEL SECURITY`, `NO FORCE ROW LEVEL SECURITY`, `DROP POLICY`, or permissive `CREATE/ALTER POLICY ... USING (true)`. Every new Quills migration MUST end with `SELECT quills_migrations.capture_schema_manifest();` as its final statement.

## Why It Exists

Kaneo users run self-hosted PostgreSQL databases with active production data, and cloud deployments perform zero-downtime rolling upgrades:

- Editing an applied migration causes checksum/drift failures on existing installations while silently passing fresh CI databases.
- Dropping or renaming a column in the same release as code changes breaks in-flight requests from the previous container revision and makes image rollbacks impossible.
- Adding a `NOT NULL` column without a `DEFAULT` fails immediately on populated production tables.
- Disabling RLS, dropping policies, or omitting `capture_schema_manifest()` breaks Quills tenant isolation and startup schema verification.

## What Violates It

- Modifying or deleting any previously committed `.sql` file under `apps/api/drizzle/` or `apps/api/drizzle/quills/`.
- Leaving an orphaned `.sql` file not referenced in `meta/_journal.json`, duplicate migration tags, or non-sequential `idx` values.
- Running plain `drizzle-kit` against Quills tables or mixing `public` and `quills` DDL into one migration.
- Introducing destructive DDL (`DROP TABLE`, `DROP COLUMN`, `ALTER COLUMN TYPE`, `RENAME`, `TRUNCATE`) or `ADD COLUMN NOT NULL` without `DEFAULT` in a standard expand migration.
- Adding `DROP ... CASCADE`, `DISABLE ROW LEVEL SECURITY`, `NO FORCE ROW LEVEL SECURITY`, `DROP POLICY`, or `USING (true)` policies.
- Creating a new Quills migration that does not conclude with `SELECT quills_migrations.capture_schema_manifest();`.

## Mechanical Enforcement

- `scripts/guardrails/check-migrations.mjs` (`pnpm guardrails:migrations`, also run inside `pnpm guardrails` and `pnpm guardrails:all`):
  - `validateLineageJournal` — verifies sequential `idx`, unique tags, no missing SQL files, and no orphaned SQL files for both `kaneo-public` and `quills`.
  - `getGitMigrationDiff` — fails if any existing `.sql` migration is modified or deleted; fails closed in CI if the git base ref is unavailable.
  - `validateNewMigrationSql` — strips SQL comments (`scripts/guardrails/sql-strip.mjs`), invokes `checkExpandOnlySql`, blocks all 5 `FORBIDDEN_NEW_MIGRATION_PATTERNS`, and requires `SELECT quills_migrations.capture_schema_manifest();` on new Quills migrations.
- `scripts/ci/check-expand-only.mjs`: enforces expand-only DDL and rejects `ADD COLUMN ... NOT NULL` without `DEFAULT`.
- `.github/workflows/quills-database.yml` and `.github/workflows/backup-restore-drill.yml`: verify real PostgreSQL migration startup, drift rejection, and backup/restore drills.

## Verification Tests

- `scripts/guardrails/guardrails.test.mjs` (unit tests for `validateLineageJournal`, `validateNewMigrationSql`, `stripSqlComments`, forbidden RLS/CASCADE patterns, and Quills manifest capture)
- `tests/api/database/` and `tests/api/utils/create-fk-supporting-indexes.test.ts`
- `.github/workflows/quills-database.yml` (fresh startup, concurrent migration runners, drift detection, and `quills_runtime` verification)

## How an Intentional Architectural Change Is Authorized

1. For a delayed **contract-phase** migration (dropping a column/table no longer referenced by the previous deployed release), add `-- expand-contract: allow-contract` with a PR justification citing the prior release that removed all readers/writers, affected row counts, bounded execution plan, and restore procedure.
2. Never add an exception for modifying applied SQL or disabling RLS; if an RLS policy must be replaced safely, do so via an reviewed forward migration with PostgreSQL `quills_runtime` isolation proofs.
3. Obtain CODEOWNERS approval on `apps/api/drizzle/`, `scripts/guardrails/`, and `docs/adr/`.
