# ADR-008: Verification Integrity & Production Incident Loop

## Architectural Law

The repository's verification infrastructure — verification scripts, guardrail scanners, declarative budgets, ratchet baselines, golden-path/invariant/incident registries, CI workflows, regression tests, and `AGENTS.md` contracts — is a protected security and reliability boundary. No change may silently weaken, bypass, or delete verification controls to make a PR green.

Two binding rules apply:

1. **Verification integrity protection**:
   - Never relax thresholds in `scripts/guardrails/budgets.json`, add new entries to `scripts/guardrails/baseline.json`, remove test assertions, commit `.only`/`.skip`/`xit`/`xtest`, or weaken rules in `scripts/guardrails/`, `scripts/verification/`, or `.github/workflows/`.
   - Never silently remove rules from `AGENTS.md`, `apps/api/AGENTS.md`, or `apps/mobile/AGENTS.md`.
2. **Mandatory 9-step production incident regression loop**:
   - Every production incident or audit-discovered high-risk defect MUST be logged in `verification/incidents.json` (`INC-XXX`), linked to affected golden paths (`verification/golden-paths.json`) and invariants (`verification/invariants.json`), covered by a failing-before/passing-after regression test, and generalized into a systemic rule whenever a defect class can recur elsewhere.
   - See [docs/verification/incident-regression-workflow.md](../verification/incident-regression-workflow.md) for the complete operational runbook.

## Why It Exists

Both human shortcuts under deadline pressure and autonomous coding agents frequently "fix" failing checks by weakening the check rather than fixing the bug:

- Expanding `baseline.json` or raising `budgets.json` turns a deterministic ratchet into dead code.
- Adding `test.skip`, `as any`, `@ts-ignore`, or empty `catch {}` hides broken invariants until production customers hit them.
- Fixing a production bug without recording an `INC-XXX` entry and systemic check guarantees the same defect class reappears in a sibling controller months later.

## What Violates It

- Adding entries to `scripts/guardrails/baseline.json` or increasing limits in `scripts/guardrails/budgets.json` without an authorized ADR change.
- Deleting or skipping tests (`test.only`, `test.skip`, `it.skip`, `describe.skip`, `skipIf(true)`, `runIf(false)`, `{ skip: true }`, `xit`, `xtest`, `fit`).
- Adding bare `eslint-disable`, `oxlint-disable`, `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `as any`, or empty `catch {}` blocks.
- Removing or disabling CI jobs in `.github/workflows/ci.yml`, `latency-budget.yml`, `quills-database.yml`, or verification workflows.
- Closing a production incident fix PR without updating `verification/incidents.json`, adding a regression test, and verifying the sibling-codebase sweep.

## Mechanical Enforcement

- `scripts/verification/check-integrity.mjs`:
  - Detects unauthorized weakening of `scripts/guardrails/budgets.json` (increased thresholds), `scripts/guardrails/baseline.json` (net additions), `verification/*.json` (deleted golden paths/invariants/incidents), `AGENTS.md` contracts, and CI verification steps.
- `scripts/verification/validate-registries.mjs`:
  - Enforces schema integrity and bidirectional links across `verification/golden-paths.json`, `verification/invariants.json`, and `verification/incidents.json`, requiring every closed incident to reference a real regression test file.
- `scripts/guardrails/ast-scanner.mjs`:
  - `no-focused-or-skipped-test`, `unsafe-suppression`, `no-as-any`, `silent-catch`.
- `scripts/guardrails/baseline.mjs`: enforces strict monotonic ratchet (zero new violations; fixed debt tightens the ratchet).
- `.github/CODEOWNERS`: requires designated owner review on `.github/workflows/`, `scripts/guardrails/`, `scripts/verification/`, `verification/`, `docs/adr/`, `apps/api/drizzle/`, and all `AGENTS.md` files.

## Verification Tests

- `scripts/verification/check-integrity.test.mjs` (positive pass on clean changes; negative tests for relaxed budgets, baseline growth, deleted registry entries, and weakened workflows)
- `scripts/verification/validate-registries.test.mjs` (incident-to-test and incident-to-invariant linkage tests)
- `scripts/guardrails/guardrails.test.mjs` (ratchet enforcement, skipped/focused test detection, suppression detection)
- `scripts/security/workflows.test.mjs` (CI workflow security invariants)

## How an Intentional Architectural Change Is Authorized

1. Document why a verification threshold, workflow step, or rule is being changed (e.g., an intentional product tradeoff or replacing one check with a stronger equivalent) in an ADR update.
2. Keep the replacement control at least as strong as the original, or explicitly record the accepted risk in `docs/verification/codebase-audit.md`.
3. Update `scripts/verification/check-integrity.mjs` allowlists/expectations and their unit tests in the same PR.
4. Obtain explicit CODEOWNERS approval from repository maintainers; note that repository-host branch protection settings (preventing admin bypass and requiring CODEOWNERS review) must be enforced in GitHub repository settings alongside `.github/CODEOWNERS`.
