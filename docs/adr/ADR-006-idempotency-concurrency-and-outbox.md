# ADR-006: Idempotency, Concurrency & Transactional Outbox

## Architectural Law

External webhooks, background jobs, scheduled sweeps, and multi-row mutations MUST be idempotent, concurrency-safe, and free of pre-commit side effects:

1. **Idempotent webhooks & monotonic state transitions**: External billing and forge webhooks (`apps/api/src/billing/controllers/handle-webhook.ts`, GitHub/GitLab/Gitea webhooks) MUST deduplicate events via persistent keys (`billingEventTable`) and guard fallback updates against overwriting newer active subscriptions (e.g., matching `creemSubscriptionId` or `IS NULL` before mutating a workspace billing row).
2. **Transactional outbox (`recordQuillsChange`)**: Quills mutations MUST record canonical audit entries, outbox events (`quills.events`), and downstream jobs atomically inside the same scoped transaction via `apps/api/src/quills/events.ts` (`recordQuillsChange`). Mail, webhooks, and WebSocket notifications MUST NEVER be dispatched before the owning transaction commits.
3. **Fenced worker leases & bounded sweeps**: Background workers (`apps/api/src/quills/jobs/worker.ts`, `apps/api/src/scheduler/leader-lock.ts`, GitHub sync `withSyncLease`) MUST hold fenced database leases and respect retry limits. Paginated batch sweeps (such as `apps/api/src/quills/privacy/retention-policies.ts`) MUST filter out already-processed rows (e.g., excluding tombstone principals) and order deterministically so batches cannot starve or infinite-loop.
4. **Serialized critical mutations & lock ordering**: Concurrent admin removals MUST serialize via `pg_advisory_xact_lock` inside the mutating transaction (`hasOtherInstanceAdmin`). Multi-entity transactions MUST await all queries before callback completion and avoid detached background work retaining scoped handles.
5. **Redis remains optional**: All core mutation durability, outbox draining, and single-instance realtime delivery MUST function cleanly when `REDIS_URL` is unset.

## Why It Exists

Distributed retries, out-of-order webhooks, and concurrent requests corrupt state whenever idempotency or locking is left to chance:

- `billing/controllers/handle-webhook.ts` fell back to updating `workspaceBillingTable` solely by `workspaceId` when `creemSubscriptionId` did not match, letting stale canceled-subscription webhooks overwrite a workspace's newly created active subscription (`INC-006`).
- `billing/controllers/create-checkout.ts` only blocked `"active"` subscriptions, allowing concurrent or repeat checkouts on `"trialing"`, `"past_due"`, or `"scheduled_cancel"` subscriptions (`INC-006`).
- `quills/privacy/retention-policies.ts` ran `anonymize` sweeps without excluding rows already assigned to the deleted-principal tombstone and without deterministic ordering, causing repeated batches to re-select the same rows and starve remaining eligible conversations (`INC-011`).
- Without `pg_advisory_xact_lock` and active-admin filtering, two admins could concurrently demote or deactivate each other, leaving zero active admins (`INC-008`).

## What Violates It

- Applying webhook updates by `workspaceId` alone without verifying `creemSubscriptionId` ownership or idempotency ledger state.
- Dispatching email, webhooks, or realtime events before `db.transaction(...)` commits.
- Running a multi-instance scheduled job without `withJobLease` / worker lease fencing.
- Paginating a mutation sweep with `.limit(N)` without filtering out already-processed rows or using deterministic `.orderBy(...)`.
- Returning a lazy Drizzle query builder or launching unawaited async work that captures a scoped transaction handle `tx`.
- Making Redis a hard requirement for outbox durability or single-node realtime delivery.

## Mechanical Enforcement

- `scripts/verification/architecture-check.mjs`:
  - `canonical-subscription-state` — enforces `blocksNewCheckout`, `SEAT_SYNC_STATUSES`, and webhook state guards via `billing/subscription-state.ts`.
  - `canonical-outbound-echo` — ensures forge webhook echo suppression shares `plugins/sync/outbound-echo.ts`.
- `scripts/guardrails/ast-db-rules.mjs`:
  - `n-plus-one-db-loop` and `unbounded-hot-query` — prevents runaway per-row DB loops and unbounded sweep queries.
- `scripts/verification/validate-registries.mjs`: verifies idempotency, outbox, and concurrency invariants in `verification/invariants.json` map to active tests.

## Verification Tests

- `tests/api/billing/subscription-state.test.ts`, `tests/api/billing/entitlement.test.ts`, `tests/api/billing/creem-seat-update.test.ts`
- `apps/api/src/quills/privacy/privacy.test.ts`, `apps/api/src/quills/privacy/erasure-by-external-id.test.ts`
- `tests/api-integration/admin-user-account-guards.test.ts`
- `apps/api/src/plugins/sync/transient-provider-error.test.ts`
- `tests/api/events/` and `tests/api/scheduler/` suites

## How an Intentional Architectural Change Is Authorized

1. Document the updated state machine, lease/lock protocol, or delivery guarantee in this ADR and `apps/api/AGENTS.md` ("Mutations, jobs, files and clients").
2. Add tests covering duplicate delivery, out-of-order replay, injected post-write rollback failure, and expired/contested leases.
3. Update `verification/invariants.json` and `verification/golden-paths.json` in the same PR.
4. Obtain CODEOWNERS approval on `docs/adr/`, `apps/api/AGENTS.md`, and `verification/`.
