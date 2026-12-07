# ADR-001: Canonical Source of Truth

## Architectural Law

Every core business capability, domain state machine, security check, and validation rule MUST have exactly one canonical implementation and one authoritative owner module. Callers across routes, controllers, schedulers, webhooks, and plugins MUST import and delegate to the canonical module rather than duplicating logic or re-declaring parallel constant sets.

Authoritative owners established across `apps/api/src/`:

| Capability | Canonical Module | Key Exports |
| --- | --- | --- |
| Cloud subscription states & gating | `apps/api/src/billing/subscription-state.ts` | `ACTIVE_ENTITLEMENT_STATUSES`, `BILLABLE_SUBSCRIPTION_STATUSES`, `CHECKOUT_BLOCKING_STATUSES`, `SEAT_SYNC_STATUSES`, `hasBillableSubscription`, `blocksNewCheckout`, `isSeatSyncEligible` |
| Strict ISO 8601 date validation | `apps/api/src/utils/validate-dates.ts` | `isStrictIsoDateString`, `validateAndParseDate`, `validateDateRange` |
| Task & custom-field validation | `apps/api/src/task/validate-task-fields.ts` | `isCustomFieldValueEmpty`, `validateCustomFieldValue`, `assertRequiredCustomFields`, `assertValidPriority`, `assertValidTaskStatus` |
| Runtime signing/sealing secret resolution | `apps/api/src/utils/auth-secret.ts` | `resolveAuthSecret`, `resolveRuntimeSecret`, `MIN_AUTH_SECRET_LENGTH` |
| Instance admin role predicate | `apps/api/src/utils/instance-admin-role.ts` | `hasInstanceAdminRole`, `instanceAdminRoleSql` |
| Webhook outbound echo suppression | `apps/api/src/plugins/sync/outbound-echo.ts` | `OUTBOUND_STATE_ECHO_WINDOW_MS`, `parseIssueUpdatedAtMs` |
| Quills board & post visibility | `apps/api/src/quills/feedback/visibility.ts` | `loadProjects`, `visibleBoard`, `seesBoard`, `boardVisible`, `onVisibleBoard`, `visiblePost` |

## Why It Exists

Parallel re-implementations drift silently whenever one call site is patched and another is missed. In Kaneo's audit, copy-pasted logic directly caused production-class regressions:

- `set-custom-field-value.ts` duplicated custom-field validation instead of calling `validateCustomFieldValue`, allowing invalid `date`, `Infinity`, and malformed values that task creation rejected (`INC-005`).
- `create-checkout.ts`, `get-workspace-billing.ts`, and `seat-reconciliation.ts` inline-checked status strings instead of sharing `subscription-state.ts`, allowing duplicate checkouts on `trialing`/`past_due`/`scheduled_cancel` subscriptions and miscounting `FREE_SEAT_ROLES` (`INC-006`, `INC-007`).
- `local-driver.ts` and `provider-config.ts` each invented hardcoded fallback secrets (`"dev-local-storage-fallback-secret"`, `"kaneo-dev-fallback-secret-change-me"`) instead of calling `resolveRuntimeSecret()` (`INC-009`).
- `quills-portal-session.ts` checked `user.role === "admin"` instead of `hasInstanceAdminRole(user.role)`, missing comma-delimited multi-role strings (`INC-012`).
- GitLab and Gitea plugins duplicated `outbound-echo.ts` instead of sharing `plugins/sync/outbound-echo.ts`.
- `quills/links/service.ts` re-encoded board visibility negatively with an inverted `NOT IN` predicate instead of matching the canonical rule in `quills/feedback/visibility.ts` (`INC-011`).

## What Violates It

- Copying or re-implementing subscription status sets (`"active"`, `"trialing"`, `"past_due"`, `"scheduled_cancel"`) outside `apps/api/src/billing/subscription-state.ts`.
- Reading `process.env.AUTH_SECRET` / `BETTER_AUTH_SECRET` with a literal fallback string instead of calling `resolveRuntimeSecret()` or `resolveAuthSecret()`.
- Checking `user.role === "admin"` instead of `hasInstanceAdminRole()` / `instanceAdminRoleSql()`.
- Parsing or validating ISO dates or custom-field values ad hoc in routes/controllers instead of using `validate-dates.ts` and `validate-task-fields.ts`.
- Duplicating plugin sync helpers across provider folders (`plugins/github`, `plugins/gitlab`, `plugins/gitea`) when a shared primitive belongs in `plugins/sync/`.
- Re-expressing Quills board-project visibility SQL outside `quills/feedback/visibility.ts` without an agreement test against the canonical rule.

## Mechanical Enforcement

- `scripts/verification/architecture-check.mjs`:
  - `canonical-auth-secret` — forbids hardcoded fallback secrets and direct unguarded `AUTH_SECRET`/`BETTER_AUTH_SECRET` fallbacks outside `apps/api/src/utils/auth-secret.ts`.
  - `canonical-instance-admin-role` — flags raw `role === "admin"` comparisons in `apps/api/src/` outside `instance-admin-role.ts`.
  - `canonical-subscription-state` — ensures billing controllers and schedulers import state predicates from `billing/subscription-state.ts`.
  - `canonical-outbound-echo` — ensures provider plugins import `OUTBOUND_STATE_ECHO_WINDOW_MS` / `parseIssueUpdatedAtMs` from `plugins/sync/outbound-echo.ts`.
- `scripts/guardrails/ast-scanner.mjs`: enforces structural modularity (`max-file-lines`, `max-function-lines`, `max-cyclomatic-complexity`) so canonical helpers stay small and composable.
- `scripts/verification/validate-registries.mjs`: verifies that every canonical owner referenced in `verification/invariants.json` and `verification/golden-paths.json` exists on disk.

## Verification Tests

- `tests/api/billing/subscription-state.test.ts` and `tests/api/billing/entitlement.test.ts`
- `tests/api/utils/validate-dates.test.ts`
- `tests/api/auth-secret.test.ts` and `tests/api/file-secret-call-sites.test.ts`
- `tests/api/utils/instance-admin-role.test.ts`
- `apps/api/src/quills/feedback/visibility.test.ts` and `apps/api/src/quills/feedback/visibility-agreement.test.ts`
- `scripts/verification/architecture-check.test.mjs` (positive and negative AST rule tests)

## How an Intentional Architectural Change Is Authorized

1. Update this ADR table when introducing a new canonical owner or intentionally splitting an existing capability into two distinct domain concepts.
2. Migrate all existing call sites in the same PR so no parallel implementation remains.
3. Update `scripts/verification/architecture-check.mjs` and its unit tests to recognize the new canonical owner.
4. Obtain CODEOWNERS approval on `docs/adr/` and `scripts/verification/` with passing `pnpm ship-check`.
