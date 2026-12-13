# ADR-002: Explicit Module & Schema Boundaries

## Architectural Law

Kaneo enforces strict unidirectional layer boundaries across packages and strict isolation between its two PostgreSQL schemas:

1. **Package layering**:
   - `apps/web` and `apps/mobile` communicate with the backend only through `@kaneo/libs` typed clients, fetchers, and public HTTP/WebSocket contracts. They MUST NOT import from `apps/api/src/`.
   - `packages/*` (`@kaneo/libs`, `@kaneo/permissions`, `@kaneo/ids`, `@kaneo/mcp`, `@kaneo/email`, `@quills/widget`) MUST NOT import runtime internals from `apps/api` or `apps/web`.
   - `apps/api` routes remain thin adapters using `createRoute` (Kaneo) or `defineQuillsRoute` (Quills); business logic lives in controllers and domain services.
2. **Dual-schema boundary (`public` vs `quills`)**:
   - Kaneo's `public` schema owns accounts, sessions, workspaces, memberships, roles, teams, projects, tasks, and `public.task_share`.
   - Quills' `quills` schema owns workspace-scoped feedback, support, portal, changelog, and privacy tables protected by forced PostgreSQL Row-Level Security under the restricted `quills_runtime` role.
   - Quills feature routes (`apps/api/src/quills/**`) MUST use `defineQuillsRoute` (which delegates to `withQuillsRequest` and supplies a tenant-scoped `Database` handle) and MUST NOT import the global platform `db` directly for Quills tables, call `withQuillsSystemWorkspace`, or issue raw `SET ROLE` / `quills.workspace_id` SQL.
   - Cross-schema joins or mutations MUST pass through audited bridge helpers (`apps/api/src/quills/framework/platform-reads.ts`, `apps/api/src/quills/links.ts`, `apps/api/src/quills/teams.ts`) and keep canonical mutations in Kaneo controllers.

## Why It Exists

Blurring layer or schema boundaries collapses tenant isolation, breaks self-hosted deployment simplicity, and couples frontend bundles to server internals:

- Calling the global platform `db` or `withQuillsSystemWorkspace` inside a Quills route bypasses PostgreSQL forced RLS and turns any missing `WHERE workspace_id = ...` clause into a cross-tenant data breach.
- Mixing `public` and `quills` table definitions or migrations destroys the clean upstream-first separation documented in `docs/architecture.md` and `apps/api/AGENTS.md`.
- Importing server modules into `apps/web` or `packages/widget` leaks secrets/dependencies and blows past bundle size budgets (`<= 15 KB` gzip for `@quills/widget`).

## What Violates It

- Any import from `apps/api` inside `apps/web`, `apps/mobile`, or `packages/*` (except type-only API client types exported via `@kaneo/libs`).
- Quills route handlers calling `createRoute` or `withQuillsRequest` directly instead of `defineQuillsRoute`.
- Calling `withQuillsSystemWorkspace` from any request route handler under `apps/api/src/quills/`.
- Executing `SET ROLE`, `RESET ROLE`, `DISABLE ROW LEVEL SECURITY`, `NO FORCE ROW LEVEL SECURITY`, or `set_config('quills.workspace_id', ...)` anywhere outside `apps/api/src/database/quills/`.
- Importing `apps/api/src/database/quills/schema/*` into upstream Kaneo core modules without going through documented extension hooks.
- Treating a platform `db` call inside a Quills transaction callback as atomic with the Quills transaction.

## Mechanical Enforcement

- `scripts/guardrails/ast-scanner.mjs`:
  - `quills-system-workspace-in-route` — blocks `withQuillsSystemWorkspace` calls in Quills request route files.
- `scripts/guardrails/ast-db-rules.mjs`:
  - `quills-privileged-sql` — blocks `SET ROLE`, `RESET ROLE`, RLS disablement, and `quills.workspace_id` GUC tampering outside `apps/api/src/database/quills/`.
- `scripts/verification/architecture-check.mjs`:
  - `layer-boundary-imports` — enforces allowed import directions between `apps/web`, `apps/api`, `packages/*`, and `apps/api/src/quills/` vs `apps/api/src/database/quills/`.
  - `quills-route-define-boundary` — ensures Quills feature routes use `defineQuillsRoute` rather than bypassing the framework wrapper.
- `scripts/guardrails/check-bundle-budgets.mjs`: enforces web and `@quills/widget` bundle isolation and size ceilings.

## Verification Tests

- `scripts/guardrails/guardrails.test.mjs` (tests `quills-privileged-sql` and `quills-system-workspace-in-route`)
- `scripts/verification/architecture-check.test.mjs` (tests cross-layer and cross-schema import violations)
- `apps/api/src/quills/test/query-performance.test.ts` (verifies `quills_runtime` restricted RLS execution)
- Quills route contract/boundary suites (`apps/api/src/quills/**/*.test.ts` and sibling `*.fixture.ts` harnesses)

## How an Intentional Architectural Change Is Authorized

1. Document the boundary exception or new cross-schema bridge in an updated ADR and `apps/api/AGENTS.md` ("Crossing the schema boundary").
2. Encapsulate any new cross-schema read/write inside an explicit, audited helper under `apps/api/src/quills/framework/` or `apps/api/src/database/quills/` with unit and PostgreSQL integration tests covering both allowed and denied tenants.
3. Narrowly update the allowlist in `scripts/verification/architecture-check.mjs` (never disable the rule globally) and add regression tests for the rule.
4. Obtain CODEOWNERS approval on `docs/adr/`, `apps/api/AGENTS.md`, and `scripts/verification/`.
