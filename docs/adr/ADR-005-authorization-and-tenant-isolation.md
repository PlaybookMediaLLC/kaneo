# ADR-005: Server-Side Authorization & Tenant Isolation

## Architectural Law

Every authenticated, workspace-scoped, project-scoped, item-shared, or instance-admin action MUST enforce authorization server-side at the trusted API/WebSocket/database boundary. A hidden UI button, valid foreign UUID/TypeID, or client-supplied `workspaceId` is never proof of access.

Mandatory isolation and authorization rules:

1. **Workspace, project, and child-resource scoping**: Every path, body, query, and bulk-operation ID MUST be verified against the authenticated workspace and its persisted parent relationship (`workspaceAccess`, `requireWorkspacePermission`, `validateWorkspaceAccess`). Bulk mutations MUST verify every supplied child resource belongs to the authorized workspace before mutating.
2. **Task shares & `limited_collaborator` isolation**: Per-item shares (`public.task_share`, `quills.item_shares`) grant access only to explicitly shared items for active workspace members; moving a project across workspaces revokes stale `task_share` rows, and WebSocket shared-task fan-out (`apps/api/src/ws/index.ts`) MUST join `workspaceUserTable` so removed members stop receiving live updates immediately.
3. **Forced RLS on `quills`**: All workspace-owned `quills` tables MUST run under forced PostgreSQL RLS (`quills_runtime` via `defineQuillsRoute` / `withQuillsRequest`). Private-board visibility MUST be enforced uniformly via `apps/api/src/quills/feedback/visibility.ts` (`onVisibleBoard`, `visibleBoard`) across reads, links, and mutations.
4. **API-key scope & session-only boundaries**: API keys MUST never access session-only account/billing/profile mutation endpoints (`requireUserSession`, including avatar upload/delete in `apps/api/src/user/index.ts` and billing checkout). Revoking an API key or membership MUST immediately revoke WebSocket access.
5. **Active last-admin preservation**: Demoting, deactivating, banning, or deleting an instance admin MUST verify at least one other **active (unbanned)** admin remains (`hasOtherInstanceAdmin(tx, userId)` under `pg_advisory_xact_lock`) across `update-user.ts`, `deactivate-user.ts`, `delete-user.ts`, and `auth-adapter.ts`.

## Why It Exists

Authorization bugs are the highest-severity failure class in multi-tenant systems. The codebase audit uncovered and remediated concrete tenant/authorization escapes across both schemas:

- `bulk-update-tasks.ts` (`removeLabel`) looked up `labelTable.id` without scoping by `workspaceId`, allowing cross-workspace label probing (`INC-002`).
- `move-project.ts` moved projects between workspaces without deleting source-workspace `task_share` rows, leaking future updates across tenants (`INC-001`).
- `has-other-instance-admin.ts` counted banned admins and `deactivate-user.ts` lacked a last-admin check and API-key WebSocket revocation (`INC-008`); `ws/index.ts` fanned out shared-task updates without confirming active workspace membership (`INC-001`).
- `quills/links.ts` (`postLink`) checked only `posts.deletedAt IS NULL` without `onVisibleBoard(projects)`, allowing callers to link/unlink posts on private boards (`INC-011`).
- `quills/links/service.ts` (`boardDeniedSql`) used an inverted `NOT IN` check that wrongly hid multi-project boards when the caller had access to one linked project (`INC-011`).
- `user/index.ts` avatar upload/delete routes lacked `requireUserSession`, permitting API-key mutation of user profile avatars (`INC-012`).

## What Violates It

- Querying or mutating child resources (`label`, `task`, `comment`, `customField`, `post`, `board`) by primary key without a workspace/parent ownership predicate.
- Trusting a body or query `workspaceId` / `projectId` / `userId` instead of authenticated context and persisted parent rows.
- Retrying a denied Quills operation through the global `db`, `withQuillsSystemWorkspace`, or a privileged role.
- Omitting `onVisibleBoard(projects)` / `visibleBoard(...)` on any Quills post/board read or link mutation.
- Exposing session-only profile, auth, or billing routes without `requireUserSession`.
- Counting banned users as remaining instance admins, or checking admin count outside the mutation transaction's advisory lock.

## Mechanical Enforcement

- `scripts/guardrails/ast-scanner.mjs`:
  - `quills-system-workspace-in-route` — forbids `withQuillsSystemWorkspace` in Quills route files.
- `scripts/guardrails/ast-db-rules.mjs`:
  - `quills-privileged-sql` — forbids `SET ROLE`, `RESET ROLE`, RLS disablement, and `quills.workspace_id` GUC tampering outside `apps/api/src/database/quills/`.
- `scripts/verification/architecture-check.mjs`:
  - `canonical-instance-admin-role` — enforces `hasInstanceAdminRole` / `instanceAdminRoleSql` instead of brittle equality checks.
  - `quills-route-define-boundary` — ensures Quills routes pass through `defineQuillsRoute` (enforcing `withQuillsRequest`, workspace access, action permission, and API-key scope).
- `scripts/guardrails/check-migrations.mjs`: forbids `DISABLE ROW LEVEL SECURITY`, `NO FORCE ROW LEVEL SECURITY`, `DROP POLICY`, and `USING (true)` permissive RLS policies.

## Verification Tests

- `tests/api/utils/workspace-access-middleware.test.ts`, `tests/api/utils/workspace-permission-grants.test.ts`, `tests/api/utils/authorize-asset-access.test.ts`
- `apps/api/src/utils/unified-identity-rbac.test.ts`, `apps/api/src/utils/role-permissions.test.ts`
- `tests/api/billing/session-required.test.ts`
- `tests/api-integration/admin-user-account-guards.test.ts`, `tests/api-integration/admin-instance-permissions.test.ts`, `tests/api-integration/admin-instance-roles.test.ts`
- `apps/api/src/quills/feedback/visibility.test.ts`, `apps/api/src/quills/feedback/visibility-route.test.ts`, `apps/api/src/quills/feedback/visibility-agreement.test.ts`
- `apps/api/src/quills/links/work-item-links.test.ts`, `apps/api/src/quills/links/closed-loop.test.ts`
- `tests/e2e/workspace-isolation-e2e.test.mjs`

## How an Intentional Architectural Change Is Authorized

1. Document the authorization model change in this ADR and `apps/api/AGENTS.md` (explicitly naming actor source, workspace/project boundary, API-key vs session rules, and RLS guarantees).
2. Add two-workspace isolation tests, denied-role tests, and API-key rejection tests proving the new boundary fails closed.
3. Update `verification/invariants.json` and any affected rule in `scripts/verification/architecture-check.mjs`.
4. Obtain CODEOWNERS approval on `docs/adr/`, `apps/api/AGENTS.md`, `verification/`, and `scripts/verification/`.
