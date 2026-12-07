# ADR-004: Golden Path Registry & Spec Conformance

## Architectural Law

Every critical user, tenant, billing, security, realtime, and data-lifecycle workflow in Kaneo MUST be registered as a canonical Golden Path (`GP-01`..`GP-16` and any future additions) in `verification/golden-paths.json`, mapped to its formal invariants in `verification/invariants.json`, and backed by executable verification tests.

Every golden path entry MUST declare:
- Stable ID (`GP-XX`), owner domain, and concise behavioral specification.
- Exact implementation entry points (real file paths in the repository).
- Linked invariant IDs (`INV-*`) and any historical incident IDs (`INC-*`).
- Concrete verification test paths covering happy paths, denial/boundary cases, and regression scenarios.

Adding a new critical workflow (new auth surface, tenant-scoped resource, billing transition, cross-schema link, external webhook, or privacy/migration pipeline) MUST register or update a golden path entry and its invariants in the same pull request.

## Why It Exists

Without a machine-validated map connecting critical product flows to their invariants and tests, regressions hide in blind spots:

- Routes get added or refactored without corresponding authorization, negative-input, or concurrency tests.
- Renaming or moving a controller silently orphans documentation and review checklists.
- Incident fixes patch a single endpoint while leaving sibling endpoints on the same golden path unprotected.

Binding golden paths, invariants, incidents, code paths, and tests into validated JSON registries makes spec-to-implementation drift a deterministic CI failure instead of a manual audit discovery.

## What Violates It

- Shipping a new critical API surface, Quills module, billing flow, or sync/webhook handler without registering or updating its entry in `verification/golden-paths.json` and `verification/invariants.json`.
- Leaving dangling file paths, missing test references, or unlinked incident IDs in `verification/*.json`.
- Deleting or downgrading a golden path's required verification test references to make a PR pass.
- Changing OpenAPI routes or Zod schemas without regenerating and committing `apps/docs/openapi.json` (`pnpm openapi:check:fix`).
- Changing Quills route definitions without maintaining a sibling `*.fixture.ts` contract harness.

## Mechanical Enforcement

- `scripts/verification/validate-registries.mjs`:
  - Validates JSON schema and structural completeness of `verification/golden-paths.json`, `verification/invariants.json`, and `verification/incidents.json`.
  - Verifies cross-references (`goldenPathIds`, `invariantIds`, `incidentIds`) have zero broken links or orphan IDs.
  - Verifies every declared implementation file and verification test file exists on disk.
- `scripts/openapi/check.mjs` (`pnpm openapi:check`): guarantees runtime Hono/Zod route contracts match committed `apps/docs/openapi.json`.
- `scripts/i18n/check.mjs` (`pnpm i18n:check`): guarantees UI copy keys conform to `i18n/en-US.json`.
- `scripts/verification/check-integrity.mjs`: detects unapproved removal or weakening of golden path or invariant registry entries.

## Verification Tests

- `scripts/verification/validate-registries.test.mjs` (positive schema/cross-reference checks and negative tests for missing files, orphan IDs, and malformed entries)
- `tests/api/utils/openapi-spec.test.ts` and `tests/api/openapi-cache.test.ts`
- `tests/e2e/smoke.test.mjs`, `tests/e2e/tasks.test.mjs`, `tests/e2e/board-workflows.test.mjs`, `tests/e2e/workspace-isolation-e2e.test.mjs` (browser golden-path proofs)

## How an Intentional Architectural Change Is Authorized

1. Update `verification/golden-paths.json` and `verification/invariants.json` in the same PR as the code change; if retiring a workflow, mark its lifecycle status explicitly and document the deprecation rationale in an ADR rather than silently deleting coverage.
2. Ensure every new or modified golden path cites real, passing unit/integration/E2E tests.
3. Run `node scripts/verification/validate-registries.mjs`, `pnpm openapi:check`, and `pnpm ship-check`.
4. Obtain CODEOWNERS approval on `verification/` and `docs/adr/`.
