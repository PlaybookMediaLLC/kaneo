# Repository Guardrails & Performance Budgets

Kaneo uses deterministic guardrails so rapid iteration ("vibe coding") stays fast without letting silent bugs, N+1 queries, full-table scans, bundle bloat, broken migrations, or cross-workspace regressions reach `staging` or `main`.

All declarative thresholds live in [`scripts/guardrails/budgets.json`](../scripts/guardrails/budgets.json). **Never relax a budget or add entries to `scripts/guardrails/baseline.json` to make a check pass** — fix the underlying code or query.

## Commands

| Command | What it enforces |
| --- | --- |
| `pnpm precommit` | Fast staged-only pre-commit gate (runs via Vite+ hooks in `.husky/pre-commit`): auto-formats and re-stages fully staged files with `oxfmt`, then runs `oxlint --deny-warnings`, staged AST/migration/ratchet guardrails, and locale `i18n:check` (when `i18n/*.json` is staged) in parallel. |
| `pnpm precommit:test` | Unit and integration tests covering staged formatting, partial-staging isolation, Oxlint/config-cache parity, staged guardrails, and fast Conventional Commit validation. |
| `pnpm guardrails` | Static AST structural cage, bug anti-pattern checks, and migration integrity on changed files. |
| `pnpm guardrails:all` | Full-repository static & migration audit against the ratchet baseline (`scripts/guardrails/baseline.json`). |
| `pnpm guardrails:migrations` | Kaneo (`public`) + Quills (`quills`) Drizzle journal integrity, immutability of applied SQL, expand-only safety, no `DROP ... CASCADE` / `DISABLE ROW LEVEL SECURITY`, and Quills `capture_schema_manifest()`. |
| `pnpm guardrails:test` | Unit tests covering the guardrail scanners, ratchet engine, migration checks, bundle budgets, and ship-check planner. |
| `pnpm perf:bundle` | Gzipped bundle speed budgets for `apps/web/dist` (entry JS, initial CSS, largest chunk, total JS) and `@quills/widget` (`<= 15 KB`). |
| `pnpm perf:queries` | Real PostgreSQL `pg_indexes` checks, `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` latency/buffer/no-`Seq Scan` plans, and per-endpoint SQL query-count (N+1) ceilings. |
| `pnpm perf:api` | Real PostgreSQL p50/p95/max endpoint latency budgets across core reads/writes and a 10x concurrent read burst with zero errors. |
| `pnpm perf:all` | Runs `perf:bundle`, `perf:queries`, and `perf:api` together. |
| `pnpm test:e2e` | Real Chromium E2E suite: auth/onboarding smoke, task persistence + realtime WebSocket + timer, board lifecycle/search/deletion, two-user workspace isolation, frontend warm speed + API request budgets, and live HTTP latency budgets. |
| `pnpm ship-check:fast` | Sub-minute local loop: changed static guardrails + guardrail tests + `pnpm lint`. |
| `pnpm ship-check` | Full pre-PR verification gate (guardrails, lint, i18n, OpenAPI, branding, typecheck, dependency security, build, bundle budgets, plus DB perf when `DATABASE_URL` is set). |
| `pnpm ship-check:full` | Everything in `ship-check` plus `perf:queries`, `perf:api`, and Chromium `test:e2e`. |

## What Each Layer Catches

### 1. Static Quality & Bug Cage (`scripts/guardrails/ast-scanner.mjs`)
- **Modularity & complexity**: files `<= 400` lines, functions `<= 60` lines (React components `<= 120` lines), cyclomatic complexity `<= 12`, nesting depth `<= 4`, parameters `<= 5`.
- **AI / vibe-coding bug prevention**:
  - `silent-catch`: empty `catch {}` blocks without handling or justification comment.
  - `n-plus-one-db-loop`: `await db.*` / `tx.*` / `pool.*` inside `for`/`while` loops in `apps/api/src/`.
  - `unbounded-hot-query`: list queries on hot tables (`taskTable`, `activityTable`, `commentTable`, `notificationTable`, `adminAuditLogTable`) missing `.limit()`.
  - `no-as-any` & `unsafe-suppression`: prevents silencing TypeScript/Oxlint with `as any`, `@ts-ignore`, `@ts-nocheck`, or bare lint disables.
  - `no-focused-or-skipped-test`: blocks committed `.only()` and `.skip()` in tests.
  - `no-console-log` & `no-debugger`: keeps application source clean.
  - `quills-privileged-sql` & `quills-system-workspace-in-route`: static backstop for `apps/api/AGENTS.md` RLS and tenant-scoping rules.
- **Ratchet baseline**: Legacy debt is snapshotted in `scripts/guardrails/baseline.json`. New and changed code must have zero new violations; fixing legacy debt tightens the ratchet.

### 2. PostgreSQL Query Performance & N+1 Detection
- `tests/api-perf/query-performance.test.ts` seeds thousands of rows across multiple workspaces and projects, runs `ANALYZE`, verifies required indexes exist in `pg_indexes`, runs `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` on hot queries (asserting execution time, shared block reads, and zero forbidden `Seq Scan`s), and instruments the `pg` Pool to fail if core API routes exceed their O(1) SQL query count budgets.
- `apps/api/src/quills/test/query-performance.test.ts` verifies `EXPLAIN (ANALYZE, BUFFERS)` and workspace tenant isolation on `quills.posts` through the restricted `quills_runtime` RLS role.

### 3. API Speed & Concurrent Burst Validation
- `tests/api-perf/api-latency-budget.test.ts` and `tests/e2e/latency-budget.test.mjs` measure warm p50/p95/max latencies for health, project list, board tasks, task detail, task creation, task status update, search, notifications, and concurrent burst traffic (zero 4xx/5xx errors, bounded tail latency).

### 4. End-to-End Browser & Frontend Speed Guardrails (`tests/e2e/`)
- `smoke.test.mjs` & `tasks.test.mjs`: signup, onboarding, persistence, realtime multi-user WebSocket sync, task timers.
- `board-workflows.test.mjs`: status transitions, reload persistence, search accuracy, reverse task deletion.
- `workspace-isolation-e2e.test.mjs`: two-user cross-workspace API/URL denial and workspace-switch cache isolation.
- `frontend-speed.test.mjs`: warm navigation timing (`DOMContentLoaded`, `load`), API request count per navigation, duplicate GET detection, and zero uncaught page errors, console errors, or HTTP 5xx responses.

## CI Enforcement
- `.github/workflows/ci.yml` runs `pnpm guardrails:all` in `quality`, `scripts/guardrails/*.test.mjs` in `unit`, and the full Chromium `tests/e2e` suite in `smoke`.
- `.github/workflows/latency-budget.yml` runs static guardrails, bundle budgets, PostgreSQL `perf:queries`, and `perf:api` against a real `pgvector` PostgreSQL 18 container on every pull request and uploads JSON reports in `.cache/guardrails/`.
