# GitHub agent intake

**Status:** Implemented in `apps/api/src/quills/agent-intake/` (Quills migration `0071_github_agent_intake`). **Milestones:** [M3](https://github.com/PlaybookMediaLLC/kaneo/issues/9), [M6](https://github.com/PlaybookMediaLLC/kaneo/issues/12).

Converts founder-approved Kaneo tasks into actionable GitHub issues that an **opted-in, unmodified** Orchestrator installation can discover — without adding upstream Kaneo migrations or auto-launching agents from untrusted customer feedback.

## Storage & schema ownership (`quills` schema)

Stored entirely in `quills` with forced PostgreSQL RLS (`quills_runtime`) so no upstream Kaneo migration is required:

- `quills.github_agent_intake_configs` (`apps/api/src/database/quills/schema/agent-intake.ts`): per-project settings `(workspace_id, kaneo_project_id, enabled, intake_label [default 'agent-ready'], intake_assignee)`.
- `quills.github_agent_intake_runs`: durable handoff ledger `(workspace_id, id, kaneo_task_id, idempotency_key, github_issue_number, github_pr_number, github_pr_url, status, approved_by_principal_id, approved_at)` with `UNIQUE (workspace_id, kaneo_task_id, idempotency_key)` and a partial unique index allowing at most one active (`awaiting_runner` or `pr_opened`) run per task.

## API contract

All routes are mounted via `defineQuillsRoute` under `/quills/{workspaceId}/agent-intake`:

- `GET /quills/{workspaceId}/agent-intake/projects/{projectId}` — read per-project intake config (`action: "read"`, native `project: ["read"]`, and project access check).
- `PUT /quills/{workspaceId}/agent-intake/projects/{projectId}` — enable/disable intake and set validated `intakeLabel` and optional `intakeAssignee` (`action: "manage_settings"`, native `project: ["update"]`, and project access check).
- `GET /quills/{workspaceId}/agent-intake/tasks/{taskId}` — list intake runs for a task (`action: "read"`, native `task: ["read"]`, and project access check).
- `POST /quills/{workspaceId}/agent-intake/tasks/{taskId}` — founder-approved handoff (`requireUserSession`, never `allowItemScoped`, `action: "update"`, native `task: ["update"]`, project access check, and required idempotency key).
- `DELETE /quills/{workspaceId}/agent-intake/tasks/{taskId}` — cancel active handoff: removes both `intakeLabel` and `intakeAssignee` on GitHub and marks the run `canceled`.

## Handoff flow & invariants

1. **Deduplicated issue lookup:** Acquires `withSyncLease("sync-create:${integrationId}:${taskId}")` and checks `findExternalLinkByTaskAndType(taskId, integrationId, "issue")`. Reuses an existing synced GitHub issue whenever present (preventing duplicate issues that break PR-to-task resolution) and creates one only if absent.
2. **Explicit execution trigger:** Applies the project's configured `intakeLabel` and optional `intakeAssignee` (handling GitHub `422` non-assignable errors cleanly).
3. **`[bot]` brief comment (zero echo loop):** Posts the founder-approved, PII-scrubbed implementation brief as a GitHub App `[bot]` issue comment rather than overwriting `task.description`. Because Kaneo's `issue-comment-created` webhook handler ignores `[bot]` authors, this prevents comment echo loops and preserves the task description.
4. **Truthful state tracking:** Records `status = "awaiting_runner"` on handoff and transitions to `pr_opened` / `merged` only when authoritative GitHub PR evidence arrives via existing webhook/event streams.
5. **Clean cancellation:** `DELETE` removes both the intake label and assignee on GitHub and marks the run `canceled` so a local Orchestrator instance does not automatically rediscover the issue.

## Security boundaries

- Untrusted customer feedback never auto-launches an agent; every handoff requires an explicit interactive founder session with `task:update` and project access.
- Public issue comments exclude private customer emails, tokens, and internal-only notes.
- See [`integrations/orchestrator/README.md`](../orchestrator/README.md) and [`apps/docs/quills/orchestrator-intake.mdx`](../../apps/docs/quills/orchestrator-intake.mdx).
