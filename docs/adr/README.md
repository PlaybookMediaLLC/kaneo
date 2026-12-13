# Architectural Decision Records (ADRs)

This directory defines the durable architectural laws of Kaneo (including its integrated Quills feedback and support modules). Each ADR specifies a binding invariant, explains the failure mode it prevents, maps concrete violations, cites the mechanical checks that enforce it, and defines the process for authorizing an intentional change.

## Index

| ADR | Title | Primary Enforcement Surface |
| --- | --- | --- |
| [ADR-001](./ADR-001-canonical-source-of-truth.md) | Canonical Source of Truth | `scripts/verification/architecture-check.mjs`, `scripts/guardrails/ast-scanner.mjs` |
| [ADR-002](./ADR-002-explicit-module-boundaries.md) | Explicit Module & Schema Boundaries | `scripts/verification/architecture-check.mjs`, `scripts/guardrails/ast-scanner.mjs`, `scripts/guardrails/ast-db-rules.mjs` |
| [ADR-003](./ADR-003-business-invariants-and-data-integrity.md) | Business Invariants & Data Integrity | `scripts/verification/validate-registries.mjs`, `scripts/guardrails/ast-db-rules.mjs`, PostgreSQL constraints |
| [ADR-004](./ADR-004-golden-path-and-spec-conformance.md) | Golden Path Registry & Spec Conformance | `scripts/verification/validate-registries.mjs`, `verification/golden-paths.json`, `verification/invariants.json` |
| [ADR-005](./ADR-005-authorization-and-tenant-isolation.md) | Server-Side Authorization & Tenant Isolation | `scripts/guardrails/ast-scanner.mjs`, `scripts/guardrails/ast-db-rules.mjs`, `scripts/verification/architecture-check.mjs`, Quills forced RLS |
| [ADR-006](./ADR-006-idempotency-concurrency-and-outbox.md) | Idempotency, Concurrency & Transactional Outbox | `scripts/verification/architecture-check.mjs`, `scripts/verification/validate-registries.mjs`, PostgreSQL locks & unique keys |
| [ADR-007](./ADR-007-migrations-and-backward-compatibility.md) | Dual-Lineage Migrations & Backward Compatibility | `scripts/guardrails/check-migrations.mjs`, `scripts/ci/check-expand-only.mjs`, Quills schema manifest |
| [ADR-008](./ADR-008-verification-integrity-and-incident-loop.md) | Verification Integrity & Production Incident Loop | `scripts/verification/check-integrity.mjs`, `scripts/verification/validate-registries.mjs`, `.github/CODEOWNERS` |
| [ADR-009](./ADR-009-safe-dependencies-and-outbound-boundaries.md) | Safe Dependencies & Outbound Boundaries | `scripts/verification/architecture-check.mjs`, `scripts/security/dependency-*.test.mjs`, SSRF & HMAC guards |

## Related Verification Documents

- [Codebase Audit & Risk Inventory](../verification/codebase-audit.md) — 16 golden paths (`GP-01`..`GP-16`), remediated incidents (`INC-001`..`INC-012`), remaining tracked risks, and enforcement limits.
- [Production Incident Regression Workflow](../verification/incident-regression-workflow.md) — Mandatory 9-step loop linking production incidents to permanent verification gates.
- [Repository Guardrails & Performance Budgets](../guardrails.md) — Static AST cage, query plans, bundle budgets, and ship-check commands.
- [Product Architecture](../architecture.md) — System overview of Kaneo `public` and Quills `quills` schemas.

## How to Authorize an Intentional Architectural Change

No contributor or automated agent may bypass an ADR by relaxing a guardrail threshold, adding a new `scripts/guardrails/baseline.json` entry, skipping a test, or weakening a verification script. When product requirements genuinely demand changing an architectural boundary:

1. **Draft an ADR update or superseding ADR** in `docs/adr/` stating the new invariant, threat model, migration path, and rollback plan.
2. **Update the machine-readable registries in the same PR**: revise `verification/golden-paths.json`, `verification/invariants.json`, and (if triggered by a defect) `verification/incidents.json` so specs, tests, and implementation stay locked in sync.
3. **Update mechanical enforcement intentionally**: modify the exact rule in `scripts/verification/` or `scripts/guardrails/` together with positive and negative unit tests proving the new boundary holds.
4. **Obtain CODEOWNERS review**: `.github/CODEOWNERS` protects `docs/adr/`, `verification/`, `scripts/verification/`, `scripts/guardrails/`, `.github/workflows/`, `apps/api/drizzle/`, and `AGENTS.md` files. All affected owners must explicitly approve.
5. **Prove verification integrity**: run `pnpm ship-check` plus the full verification suite (`validate-registries`, `architecture-check`, `check-integrity`) and include the passing evidence in the PR description.
