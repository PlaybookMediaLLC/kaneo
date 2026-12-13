# Production Incident Regression Workflow

Every production incident, security vulnerability, or high-severity audit defect MUST complete this 9-step regression loop before the incident is closed. The goal is never merely to patch one symptom, but to eliminate the entire defect class permanently across Kaneo and Quills.

Registries governed by this workflow:
- [`verification/incidents.json`](../../verification/incidents.json) — Canonical incident ledger (`INC-001`..`INC-NNN`).
- [`verification/golden-paths.json`](../../verification/golden-paths.json) — Canonical golden paths (`GP-01`..`GP-16`).
- [`verification/invariants.json`](../../verification/invariants.json) — Formal business, tenant, concurrency, and security invariants (`INV-01`..`INV-18`).

---

## Mandatory 9-Step Regression Loop

### Step 1: Triage & Intake
Open a GitHub issue using [`.github/ISSUE_TEMPLATE/production_incident.yml`](../../.github/ISSUE_TEMPLATE/production_incident.yml). Capture:
- Exact reproduction payload, route/job/migration, and observed vs. expected behavior.
- Severity (`critical`, `high`, `medium`) and blast radius (single workspace, cross-tenant, billing, auth, data loss).
- Affected golden paths (`GP-01`..`GP-16`) and violated invariants (`INV-01`..`INV-18`).

### Step 2: Assign Next Incident ID & Scope the Boundary
Allocate the next monotonic ID (`INC-NNN`) in `verification/incidents.json`. State the exact data/permission boundary before touching code (per `apps/api/AGENTS.md`): touched tables and schemas (`public` vs `quills`), actor/workspace identity source, transaction boundaries, and external side effects.

### Step 3: Write a Failing Regression Test First
Add a deterministic test that reproduces the exact incident failure **before** applying the fix:
- Unit/domain/adversarial regressions belong in `tests/verification/incident-regressions.test.ts` or the domain's sibling `*.test.ts` file.
- Cross-workspace, PostgreSQL RLS, or migration defects MUST include a real PostgreSQL test (`tests/api-integration/` or `apps/api/src/quills/**/*.test.ts`).
- Concurrency or state-machine defects (e.g., webhook races, last-admin lock races, worker lease races) MUST add or update a bounded formal model under `verification/formal/` (`.tla` + `.model.mjs`) with a negative buggy-variant model proving the checker catches the bug.

Confirm the test fails against the unpatched code.

### Step 4: Identify the Root Cause & Canonical Owner
Diagnose **why** the defect was possible, not just where it manifested:
- Did two code paths duplicate logic that belongs in a single canonical module (`ADR-001`)?
- Was a workspace/project/visibility check missing at the server/DB boundary (`ADR-005`)?
- Was a webhook, retry, or sweep non-idempotent or unserialized (`ADR-006`)?

Fix the root cause inside the authoritative owner module rather than adding a localized patch at a single call site.

### Step 5: Sweep Sibling Code Paths for the Same Defect Class
Search the entire repository for every sibling endpoint, controller, plugin, job, or Quills route sharing the same pattern (for example: all bulk actions when one bulk action misses a `workspaceId` scope; all Forge plugins when one webhook verifier has a hex-truncation bug; all admin mutation routes when one omits `hasOtherInstanceAdmin`). Fix every uncovered instance in the same PR or file tracked follow-up incidents immediately.

### Step 6: Convert the Defect Class into a Mechanical Gate
Ask: *How do we make it mechanically impossible for this defect class to return?*
- Add a static AST/architecture rule in `scripts/verification/architecture-check.mjs` or `scripts/guardrails/` (with positive and negative unit tests).
- Or tighten a migration/schema check in `scripts/guardrails/check-migrations.mjs` / `scripts/ci/check-expand-only.mjs`.
- Or add a CVE/security regression test in `scripts/security/` or a formal model check in `scripts/verification/model-checker.mjs`.
- If a new architectural law or canonical owner was established, update `docs/adr/ADR-001..009`.

### Step 7: Update Machine-Readable Registries
In the same PR, update:
1. `verification/incidents.json` — add the `INC-NNN` record with `id`, `title`, `discoveredIn`, `severity`, `rootCause`, `fixFiles`, `regressionTests`, `goldenPaths`, `invariants`, and `systemicPrevention`.
2. `verification/golden-paths.json` — ensure affected `GP-*` entries reference any new implementation files or verification tests.
3. `verification/invariants.json` — add or tighten the `INV-*` entry if the incident exposed a previously unrecorded invariant.

### Step 8: Run Full Verification & Integrity Checks
Execute all relevant verification gates and confirm zero weakened checks:
- Focused regression tests (proving the Step 3 test now passes).
- `node scripts/verification/validate-registries.mjs` — verifies zero broken links or missing files across `incidents.json`, `golden-paths.json`, and `invariants.json`.
- `node scripts/verification/architecture-check.mjs` and `node scripts/verification/check-integrity.mjs`.
- `node scripts/verification/model-checker.mjs` (when a formal model was added or touched).
- `pnpm guardrails` / `pnpm ship-check` (and `pnpm openapi:check` if routes/schemas changed).

### Step 9: Independent Review, Closure & Audit Inventory Update
Submit the PR for independent engineering review and CODEOWNERS sign-off (required whenever `verification/`, `scripts/verification/`, `scripts/guardrails/`, `docs/adr/`, `.github/workflows/`, `apps/api/drizzle/`, or `AGENTS.md` are modified). Link the merged PR and `INC-NNN` ID back to the GitHub incident issue, and update [`docs/verification/codebase-audit.md`](./codebase-audit.md) if any residual risk remains tracked.

---

## Rejection Criteria (Do Not Merge)

A production incident fix PR MUST NOT be merged if:
- No failing-before/passing-after regression test was added.
- `verification/incidents.json` was not updated or fails `validate-registries.mjs`.
- A sibling code path with the same vulnerability was left unexamined.
- Any existing test was skipped/weakened, `scripts/guardrails/baseline.json` grew, or `scripts/guardrails/budgets.json` was relaxed (`ADR-008`).
