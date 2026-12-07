# ADR-003: Business Invariants & Data Integrity

## Architectural Law

Every critical business invariant MUST be enforced at the strongest practical layer — domain validation, transactional boundaries, and PostgreSQL constraints/locks — so invariants hold even when the React UI is bypassed via direct REST, API keys, webhooks, MCP, mobile clients, or concurrent requests.

Core invariants that MUST hold unconditionally:

1. **Strict input validation at the API boundary**: dates (`isStrictIsoDateString` / `validateAndParseDate`), custom field values (`validateCustomFieldValue`), bounded request bodies (`boundedRequestBody`), and escaped `LIKE` patterns (`escapeLikePattern`) MUST reject malformed input with `400`/`413` rather than throwing `500` or corrupting data.
2. **Referential & lifecycle integrity on moves/deletes**: moving or deleting a parent resource (such as `moveProject`) MUST atomically revoke or detach dependent access rows (`workspaceMemberProjectTable`, `taskShareTable`, `board_projects`, `post_tasks`) inside the same transaction.
3. **Billable seat & subscription truth**: subscription states, checkout eligibility, and seat reconciliation MUST derive from `billing/subscription-state.ts` and `@kaneo/permissions` (`FREE_SEAT_ROLES`), excluding free roles such as `limited_collaborator` from paid seat counts.
4. **Active admin & invitation state integrity**: an instance MUST retain at least one active (unbanned) admin across demotion, deactivation, and deletion (`hasOtherInstanceAdmin` under `pg_advisory_xact_lock`); only `pending`, unexpired invitations may validate as `valid: true`.
5. **Bounded hot queries & storage cleanup integrity**: hot-table list queries MUST be bounded (`.limit()`), and storage cleanup queues MUST delete from the active driver (`local` or `s3`) while checking cross-schema object references.

## Why It Exists

UI-only checks or incomplete server-side invariants fail immediately under direct API calls, background schedulers, or race conditions:

- `listTasksQuery` accepted arbitrary strings for `dueBefore`/`dueAfter`, causing unguarded `Date` errors and `500` DoS responses (`INC-003`).
- `globalSearch` interpolated raw `%` and `_` wildcards into `ILIKE` patterns (`INC-004`).
- `set-custom-field-value.ts` bypassed date and finite-number validation (`INC-005`).
- `moveProject` moved a project across workspaces while leaving stale `task_share` rows pointing at the source workspace (`INC-001`).
- `seat-reconciliation.ts` counted all `workspace_user` rows including `FREE_SEAT_ROLES`, causing recurring Creem seat-sync drift (`INC-007`).
- `getInvitationDetails` returned `valid: true` for `rejected` invitations (`INC-012`), and `cleanup-queue.ts` always invoked S3 deletion even when `STORAGE_DRIVER=local` (`INC-009`).

## What Violates It

- Relying on frontend form validation without matching Zod + domain-controller enforcement in `apps/api`.
- Moving, archiving, or deleting a workspace/project/task without cleaning up dependent shares, member-project grants, or links inside the same transaction.
- Spreading unvalidated request bodies into Drizzle `.insert()` or `.update()` calls.
- Querying hot tables (`taskTable`, `activityTable`, `commentTable`, `notificationTable`, `adminAuditLogTable`) without `.limit()`.
- Performing raw `ILIKE`/`LIKE` matching on user input without `escapeLikePattern`.
- Allowing partial bulk mutations when one element fails validation or authorization (must be all-or-nothing unless an explicit partial contract is tested).

## Mechanical Enforcement

- `scripts/guardrails/ast-db-rules.mjs`:
  - `unbounded-hot-query` — rejects unbounded `select().from(...)` and relational `findMany()` calls on hot tables.
  - `n-plus-one-db-loop` — rejects `await db.*` / `tx.*` / `pool.*` inside loops in `apps/api/src/`.
- `scripts/guardrails/ast-scanner.mjs`:
  - `silent-catch`, `no-as-any`, `unsafe-suppression` — prevents swallowing invariant failures or bypassing TypeScript checks.
- `scripts/verification/architecture-check.mjs`:
  - `escaped-like-pattern` — checks search queries for unescaped wildcard interpolation.
  - `strict-date-and-field-validation` — verifies canonical date/custom-field validators remain wired.
- `scripts/verification/validate-registries.mjs`: verifies every invariant in `verification/invariants.json` has an active enforcement layer and linked verification tests.

## Verification Tests

- `tests/api/utils/validate-dates.test.ts`
- `tests/api/search/like-pattern.test.ts`
- `tests/api/custom-field/choice-options.test.ts`, `tests/api/custom-field/resolve-field-update.test.ts`
- `tests/api/billing/subscription-state.test.ts`, `tests/api/billing/creem-seat-update.test.ts`
- `tests/api-integration/admin-user-account-guards.test.ts`
- `tests/api-perf/query-performance.test.ts` (PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` + query-count ceilings)
- `apps/api/src/storage/self-hosting.test.ts`, `apps/api/src/storage/quills-storage.test.ts`

## How an Intentional Architectural Change Is Authorized

1. Update the affected invariant entry in `verification/invariants.json` and document the new contract in this ADR (or a superseding ADR).
2. Prove the replacement invariant is enforced at the API/domain/DB layer (never downgrade an invariant to UI-only).
3. Update or add unit and PostgreSQL integration tests covering both the positive contract and the negative bypass attempt.
4. Obtain CODEOWNERS review on `verification/invariants.json`, `docs/adr/`, and any touched guardrail/verification script.
