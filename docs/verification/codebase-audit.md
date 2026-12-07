# Consolidated Codebase Audit & Risk Inventory

**Scope:** Kaneo (`public` schema) and integrated Quills (`quills` schema) across `apps/api`, `apps/web`, `packages/*`, `scripts/guardrails`, `scripts/verification`, and `apps/api/drizzle`.  
**Canonical Registries:** [`verification/golden-paths.json`](../../verification/golden-paths.json), [`verification/invariants.json`](../../verification/invariants.json), [`verification/incidents.json`](../../verification/incidents.json), [`verification/formal/`](../../verification/formal/).

---

## 1. Golden Path Inventory (`GP-01`..`GP-16`)

| ID | Golden Path | Criticality | Governing Invariants |
| --- | --- | --- | --- |
| `GP-01-auth-bootstrap-registration` | Authentication, Instance Bootstrap, Registration & Sessions | Critical | `INV-01`, `INV-06`, `INV-07`, `INV-13` |
| `GP-02-api-keys-and-oauth` | API Keys, OAuth/OIDC, Backchannel Logout & MCP OAuth | Critical | `INV-01`, `INV-07`, `INV-13` |
| `GP-03-workspace-membership-rbac` | Workspace Membership, Invitations, Roles & Ownership Transfer | Critical | `INV-01`, `INV-02`, `INV-08`, `INV-13` |
| `GP-04-projects-and-columns` | Projects, Columns, Public Boards & Cross-Workspace Project Move | Critical | `INV-02`, `INV-03`, `INV-12` |
| `GP-05-tasks-board-lifecycle` | Tasks, Board Pagination, Reordering, Bulk Mutations & Recurrence | Critical | `INV-02`, `INV-04`, `INV-12`, `INV-15` |
| `GP-06-collaboration-comments-labels-relations` | Comments, Labels Pending Deletion, Relations, Custom Fields, Time Entries & Workflow Rules | High | `INV-02`, `INV-04`, `INV-12` |
| `GP-07-search-notifications-realtime` | Global Search, Notifications & Realtime WebSocket Delivery | Critical | `INV-02`, `INV-03`, `INV-07`, `INV-15` |
| `GP-08-billing-subscriptions-entitlements` | Billing, Subscriptions, Entitlements, Trials & Seat Reconciliation | Critical | `INV-05` |
| `GP-09-instance-admin-audit-webhooks` | Instance Administration, Active Last-Admin Guard, Audit Log & Admin Webhooks | Critical | `INV-06`, `INV-07`, `INV-17` |
| `GP-10-quills-rls-and-outbox` | Quills Multi-Tenant RLS, Scoped Request Framework & Transactional Outbox Worker | Critical | `INV-09`, `INV-10`, `INV-11` |
| `GP-11-quills-feedback-support-links` | Quills Feedback Boards, Support Inbox, Mailboxes & Cross-Schema Links | High | `INV-02`, `INV-09`, `INV-14` |
| `GP-12-quills-releases-privacy-transfer` | Quills Verified Releases, GDPR Privacy Erasure/Retention & Workspace Transfer | High | `INV-09`, `INV-10`, `INV-14` |
| `GP-13-quills-portal-widget-public` | Quills Public Portal, Cookie-Free Widget & Signed Machine Endpoints | High | `INV-01`, `INV-09`, `INV-13` |
| `GP-14-forge-integrations-webhooks-sync` | Forge Integrations, Inbound/Outbound Webhooks, SSRF Protection & Sync Rules | High | `INV-11`, `INV-16` |
| `GP-15-imports-storage-scheduler-plugins` | Workspace Importers, Signed Storage Lifecycle, Scheduler & Plugin Host | High | `INV-11`, `INV-16`, `INV-17` |
| `GP-16-database-migrations-integrity` | Dual-Schema Database Migrations, Expand-Only Safety & Index Integrity | Critical | `INV-09`, `INV-18` |

---

## 2. Remediated Concrete Defects (`INC-001`..`INC-012`)

Every defect discovered during this codebase audit has been fixed in source, logged in `verification/incidents.json`, linked to affected golden paths and invariants, and locked with regression tests and systemic rules:

| Incident | Severity | Defect Summary | Remediated Files | Systemic Prevention |
| --- | --- | --- | --- | --- |
| `INC-001` | Critical | `moveProject` deleted `workspaceMemberProjectTable` but left source-workspace `task_share` rows intact (cascading shares into target workspace); `fanoutSharedTaskUpdate` pushed WebSocket events without verifying active workspace membership. | `apps/api/src/project/controllers/move-project.ts`, `apps/api/src/ws/index.ts` | `ADR-005`, `INV-02`/`INV-03`, `architecture-check.mjs`, `tests/verification/incident-regressions.test.ts` |
| `INC-002` | High | Bulk `removeLabel` looked up `labelTable.id` without a `workspaceId` filter, enabling cross-workspace label existence probing. | `apps/api/src/task/controllers/bulk-update-tasks.ts` | `ADR-005`, `INV-02`, bulk tenant-isolation regression tests |
| `INC-003` | High | `listTasksQuery` accepted arbitrary `dueBefore`/`dueAfter` strings (triggering HTTP `500` DoS on private/public boards), and `validateAndParseDate` allowed ISO calendar rollovers (e.g., `2025-02-31`). | `apps/api/src/utils/validate-dates.ts`, `apps/api/src/task/schema.ts`, `apps/api/src/task/validate-task-fields.ts` | `ADR-001`, `INV-12`, canonical `isStrictIsoDateString` + rollover fuzzing |
| `INC-004` | High | `globalSearch` interpolated unescaped `%` and `_` SQL `LIKE` wildcards into `ILIKE` search patterns. | `apps/api/src/search/controllers/global-search.ts` | `ADR-001`, `ADR-003`, `INV-15`, `escapeLikePattern` + adversarial wildcard tests |
| `INC-005` | High | `set-custom-field-value.ts` duplicated validation logic instead of delegating to `validate-task-fields.ts`, bypassing strict date validation and finite-number (`Infinity`) checks. | `apps/api/src/custom-field/controllers/set-custom-field-value.ts` | `ADR-001`, `ADR-003`, `INV-12`, canonical `validateCustomFieldValue` + mutation testing |
| `INC-006` | Critical | Stale Creem subscription webhooks could fall back to updating `workspaceBillingTable` by `workspaceId` alone and overwrite a newer active subscription; `create-checkout.ts` only blocked `"active"`, allowing duplicate checkouts on `trialing`, `past_due`, and `scheduled_cancel`. | `apps/api/src/billing/subscription-state.ts`, `apps/api/src/billing/controllers/handle-webhook.ts`, `apps/api/src/billing/controllers/create-checkout.ts`, `apps/api/src/billing/controllers/get-workspace-billing.ts`, `apps/api/src/billing/controllers/sync-seats.ts` | `ADR-001`, `ADR-006`, `INV-05`, formal model `verification/formal/billing-subscription.*` (`SPEC-01`) + negative buggy-variant counterexample |
| `INC-007` | High | `seat-reconciliation.ts` counted all `workspace_user` rows instead of excluding `FREE_SEAT_ROLES` (such as `limited_collaborator`) and inline-hardcoded status strings instead of `SEAT_SYNC_STATUSES`. | `apps/api/src/scheduler/seat-reconciliation.ts` | `ADR-001`, `ADR-003`, `INV-05`, canonical `FREE_SEAT_ROLES` + `SEAT_SYNC_STATUSES` |
| `INC-008` | Critical | `hasOtherInstanceAdmin` counted banned admins as active remaining admins; `deactivateUser` lacked a last-admin check and API-key WebSocket revocation on deactivation; `delete-user.ts`, `update-user.ts`, and `auth-adapter.ts` needed excluded-user active-admin checks. | `apps/api/src/utils/has-other-instance-admin.ts`, `apps/api/src/admin/controllers/deactivate-user.ts`, `apps/api/src/admin/controllers/delete-user.ts`, `apps/api/src/admin/controllers/update-user.ts`, `apps/api/src/database/auth-adapter.ts` | `ADR-005`, `ADR-006`, `INV-06`/`INV-07`, formal model `verification/formal/instance-admin-safety.*` (`SPEC-02`) + negative counterexample |
| `INC-009` | Critical | Hardcoded fallback signing/encryption secrets existed in `local-driver.ts` (`"dev-local-storage-fallback-secret"`) and `provider-config.ts` (`"kaneo-dev-fallback-secret-change-me"`); `local-driver.ts` lacked upfront `Content-Length` enforcement; `cleanup-queue.ts` always invoked S3 deletion even when `STORAGE_DRIVER=local`. | `apps/api/src/utils/auth-secret.ts`, `apps/api/src/storage/local-driver.ts`, `apps/api/src/storage/cleanup-queue.ts`, `apps/api/src/admin/providers/provider-config.ts` | `ADR-001`, `ADR-009`, `INV-11`/`INV-17`, canonical `resolveRuntimeSecret()` + `architecture-check.mjs` secret-fallback ban |
| `INC-010` | High | Gitea HMAC verifier decoded unvalidated hex via `Buffer.from(..., "hex")` (silently truncating on non-hex chars) and fell back to `===` in `catch`; `assert-public-destination.ts` missed IPv4/IPv6 multicast ranges; `destination-lookup.ts` omitted `family: 0` dual-stack DNS checks; `guarded-fetch.ts` kept credentials across `http:` -> `https:` redirects without checking default ports. | `apps/api/src/plugins/gitea/utils/verify-signature.ts`, `apps/api/src/utils/assert-public-destination.ts`, `apps/api/src/import/destination-lookup.ts`, `apps/api/src/import/guarded-fetch.ts` | `ADR-009`, `INV-16`, adversarial SSRF/HMAC tests + mutation testing |
| `INC-011` | Critical | Quills `postLink` (`PUT`/`DELETE`) checked `deletedAt IS NULL` without `onVisibleBoard(projects)`, allowing linking/unlinking posts on private boards; `boardDeniedSql` in `quills/links/service.ts` used an inverted `NOT IN` check for multi-project boards; `retention-policies.ts` `anonymize` sweeps did not exclude already-tombstoned principals or order deterministically, starving later rows and missing `NULL` `source` on `messenger`. | `apps/api/src/quills/links.ts`, `apps/api/src/quills/links/service.ts`, `apps/api/src/quills/privacy/retention-policies.ts` | `ADR-001`, `ADR-005`, `ADR-006`, `INV-14`, canonical `onVisibleBoard` + regression tests |
| `INC-012` | High | Avatar upload/delete routes in `apps/api/src/user/index.ts` lacked `requireUserSession`, allowing scoped API keys to mutate user avatars; `getInvitationDetails` returned `valid: true` for `rejected`/non-`pending` invitations; `portalOnly` checked `user.role === "admin"` instead of `hasInstanceAdminRole(user.role)`. | `apps/api/src/user/index.ts`, `apps/api/src/utils/check-registration-allowed.ts`, `apps/api/src/utils/quills-portal-session.ts` | `ADR-001`, `ADR-005`, `INV-01`/`INV-13`, `architecture-check.mjs` rule banning raw `user.role === "admin"` |

Additional structural consolidations completed in the same pass:
- Consolidated duplicate GitLab/Gitea webhook echo helpers into `apps/api/src/plugins/sync/outbound-echo.ts` (deleted `plugins/gitea/utils/outbound-echo.ts` and `plugins/gitlab/utils/outbound-echo.ts`).
- Hardened SQL comment stripping (`scripts/guardrails/sql-strip.mjs`), expand-only `ADD COLUMN NOT NULL` detection (`scripts/ci/check-expand-only.mjs`), relational `findMany` unbounded-query detection (`scripts/guardrails/ast-db-rules.mjs`), and `test.skipIf(true)`/`runIf(false)`/`{ skip: true }` detection (`scripts/guardrails/ast-scanner.mjs`).

---

## 3. Remaining Tracked Risks (Prioritized Follow-Up)

These risks were identified during the audit and are explicitly tracked for targeted follow-up PRs rather than left implicit:

1. **GDPR anonymization edit-history scrubbing (`apps/api/src/quills/privacy/erase-customer.ts`)**:
   - *Risk:* When customer erasure runs in `anonymize` mode (rewriting `postComments` author/body), verify and scrub any associated historical comment edit-history snapshots or cached body revisions so PII cannot persist in secondary history tables after anonymization.
   - *Affected paths:* `GP-12-quills-releases-privacy-transfer`, `INV-14`.
2. **Workspace transfer archive private-child filtering (`apps/api/src/quills/transfer/archive.ts`)**:
   - *Risk:* `archive.ts` already filters `conversation_messages` and `files` attached to `visibility = 'private'` conversations (`#301`), but every newly added or secondary child table referencing private conversations/mailboxes (e.g., tags, notes, metadata join rows) must be audited and covered by negative export tests proving zero private-thread child rows leak into workspace archives.
   - *Affected paths:* `GP-12-quills-releases-privacy-transfer`, `INV-02`, `INV-09`.
3. **MCP OAuth fine-grained scoping (`packages/mcp/src/auth/`, `tests/api/mcp-oauth-security.test.ts`)**:
   - *Risk:* Ensure MCP OAuth tokens and dynamic client registrations enforce narrow per-workspace and per-action scopes matching API-key capability ceilings (and cannot invoke session-only routes or cross-workspace tools when a user belongs to multiple workspaces).
   - *Affected paths:* `GP-02-api-keys-and-oauth`, `INV-01`, `INV-13`.
4. **Legacy static guardrail debt (`scripts/guardrails/baseline.json`)**:
   - *Risk:* `scripts/guardrails/baseline.json` currently snapshots **1,894** pre-existing structural/hygiene findings across legacy files. While the ratchet blocks any net increase, large legacy files (such as `apps/api/src/task/index.ts` and `apps/api/src/quills/privacy/erase-customer.ts`) remain harder to audit and should be decomposed opportunistically when touched.

---

## 4. Explicit Verification System Limitations

Honest engineering requires documenting what automated repo-level verification **cannot** prove on its own:

1. **GitHub repository governance & admin bypass**:
   - `.github/CODEOWNERS` and `scripts/verification/check-integrity.mjs` live inside the git repository. They **cannot** prevent a GitHub repository administrator from disabling branch protection, bypassing CODEOWNERS review, skipping required status checks, or force-pushing directly to `main`/`staging`. Organization-level Rulesets with administrator enforcement and audit-log monitoring MUST be maintained in GitHub settings.
2. **Bounded formal models vs. full runtime fidelity**:
   - Bounded TLA+ / JS state-space models in `verification/formal/` (`billing-subscription`, `instance-admin-safety`, `quills-job-worker-lease`) prove protocol safety over bounded actor/event counts (e.g., 2–3 admins, bounded webhook sequences). They do not replace real PostgreSQL transaction/isolation testing (`tests/api-integration/`, `.github/workflows/quills-database.yml`) or runtime load/latency tests (`pnpm perf:queries`, `pnpm perf:api`).
3. **Static AST & regex boundary limits**:
   - Static rules in `scripts/guardrails/` and `scripts/verification/architecture-check.mjs` catch syntactic anti-patterns, forbidden imports, and missing wrappers, but cannot statically prove arbitrary dynamic SQL semantics, runtime Drizzle query plans, or business-logic correctness across indirection. Runtime integration and adversarial tests remain mandatory.
4. **External provider & deployment-environment drift**:
   - Webhook payload schema changes at Creem, GitHub, GitLab, Gitea, or OAuth/OIDC providers, as well as operator misconfigurations (weak TLS, exposing local storage or setting `KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS=true` on untrusted networks), occur outside CI and require operational monitoring and backup/restore drills (`.github/workflows/backup-restore-drill.yml`).
