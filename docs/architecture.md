# Product architecture

## Product premise

Quills (built on the Playbook Media fork of **Kaneo**) is a feedback-to-delivery system for **independent software founders**. It combines:

1. **Customer-facing feedback, portal, widget, and support modules (`quills` schema):** product-specific feedback portals, embeddable support/feedback widgets, votes, comments, triage, roadmaps, verified changelogs, help center, status pages, email channels, white-label branding, and requester updates.
2. **Upstream Kaneo project management (`public` schema):** authentication, accounts, workspaces, memberships, custom & static roles, projects, tasks, comments, GitHub synchronization, REST/OpenAPI, WebSockets, and MCP.
3. **Unmodified Orchestrator.inc (optional external runner):** independent local desktop/daemon application installed by the founder that polls eligible GitHub issues and runs the founder's own local coding agents.

There is **one founder-facing web application** backed by **one PostgreSQL database** with **two isolated schema lineages** (`public` and `quills`) and zero required external control planes. A single self-hosted instance runs cleanly with `REDIS_URL` unset.

## Ownership boundaries

| Surface | Owner and policy |
| --- | --- |
| `apps/api/src/*` (outside `quills/`), `apps/web/src/*` (outside `quills/`), `packages/libs`, `packages/permissions`, `packages/cli`, `packages/mcp` | Upstream-first Kaneo core; integrate through extension points, narrow hooks, and minimal migrations (`apps/api/drizzle/`) |
| `apps/api/src/database/quills/`, `apps/api/src/quills/`, `apps/api/drizzle/quills/` | Playbook-owned `quills` schema (185 forced-RLS tenant-scoped tables under `quills_runtime`), domain routes (`defineQuillsRoute`), jobs, verified releases, per-item shares, and GitHub agent intake |
| `apps/web/src/quills/`, `packages/widget/`, `packages/email/src/quills/` | Playbook-owned customer portal, teammate feedback/support UI, embeddable widget (`browser.js` + iframe `host.js`), and white-label email templates |
| `integrations/github-agent-intake` | Documentation and contract reference for the Playbook-owned GitHub issue-intake adapter (`apps/api/src/quills/agent-intake/`) |
| `integrations/orchestrator` | Playbook-owned setup guide, compatibility checklist, and handoff contract for unmodified Orchestrator.inc |
| `vendor/orchestrator` | Placeholder only — Orchestrator is never patched or vendored in place |
| `branding/`, `scripts/branding/`, `NOTICE` | Original customer-facing product identity, SHA-256-audited visual assets, automated branding checks, and upstream MIT/Apache-2.0 legal notices |

## Operational founder loop (no custom runner required)

```text
Customer portal / embedded widget (white-label capable, raster launcher icon)
    -> feedback post & evidence (quills.posts)
    -> founder triage & board delivery routing (boards.settings.delivery)
    -> canonical Kaneo task (public.task + quills.post_tasks)
    -> GitHub issue sync (Kaneo GitHub plugin, deduplicated via withSyncLease)
    -> explicit founder approval for agent intake (quills.github_agent_intake_runs)
       • reuses existing synced GitHub issue (never creates a duplicate)
       • applies configured intake label + optional assignee
       • posts PII-scrubbed implementation brief as a GitHub App [bot] comment
       • records status = awaiting_runner
    -> optional unmodified Orchestrator polls matching GitHub issues locally
    -> local coding agent (Claude Code / Codex / OpenCode) opens PR & runs CI
    -> GitHub PR evidence transitions intake run (pr_opened -> merged)
    -> verified release draft recorded manually or from CI (quills.verified_releases)
    -> founder reviews & approves release in Verified Releases UI
    -> public changelog published, linked feedback marked shipped, open tickets closed,
       and each requester receives one deduplicated update via verified sending domain
```

**A click in the website is not remote execution.** Founders independently install and configure the official unmodified Orchestrator app, local coding CLI, repository, and GitHub tracker intake filters. Offline runners or unmatched filters remain truthfully displayed as `awaiting_runner`, never `running`.

## Data & tenancy model

Kaneo's `public` schema owns canonical identity, workspaces, memberships, permissions, projects, tasks, `public.task_share`, `public.admin_audit_log`, and `public.workspace_ownership_transfer`.

The `quills` schema owns 185 workspace-scoped feature tables protected by PostgreSQL forced Row-Level Security (`quills_runtime`) and an independent Drizzle migration history (`apps/api/drizzle/quills/`):

- **Feedback & delivery linkage:** `boards` (with `boards.settings.delivery` for delivery routing, separate from `board_projects` private visibility gating), `posts`, `post_votes`, `post_comments`, `post_tasks`, `ticket_posts`, `verified_releases`, `release_notifications`.
- **White-label & verified mail:** `settings` (including `widget_icon_key` tracked in shared storage cleanup), `brands`, `email_templates`, `email_sending_domains` (ownership TXT + SPF + DKIM via AWS SES Easy DKIM or DNS-only/SMTP), `channel_accounts`, `email_log`.
- **Access control & collaboration:** static default-deny `limited_collaborator` free seats backed by `public.task_share` and `quills.item_shares` (typed nullable FKs to `posts`, `tickets`, and `conversations`), custom roles in `public.workspace_role` with immediate WebSocket revocation, and two-step confirmed ownership transfer in `public.workspace_ownership_transfer`.
- **Audit & outbox durability:** `quills.events` + `quills.audit_log` commit atomically inside each scoped transaction; background workers drain the outbox (including durable projection of 7 feedback admin categories into `public.admin_audit_log` with `source_event_id` deduplication) without requiring Redis.
- **Agent intake:** `quills.github_agent_intake_configs` and `quills.github_agent_intake_runs` store per-project intake settings and idempotent handoff runs without touching upstream Kaneo tables.

## State, evidence & security invariants

- **Verified releases:** A merged PR is **not** automatically a customer release. Public release drafts exclude hidden, unmoderated, or private-board posts, and customer notifications fire only after founder approval.
- **Untrusted customer input:** Feedback posts, attachments, and screenshots are treated as untrusted; PII is scrubbed before posting an approved implementation brief to GitHub, and custom widget launcher icons strictly accept raster images only (no SVG).
- **Fail-closed tenancy:** Public portal/widget routes use `withQuillsAudience` (read-only, non-disclosing 404). `limited_collaborator` seats have zero broad read statements and never connect to `/ws/:projectId` project broadcasts.

## Optional future path: local companion bridge (M7)

If demand justifies live agent logs, follow-up prompts, or remote stop/retry from the web UI, a separate Playbook-owned local companion may open an outbound authenticated connection to the server and speak to Orchestrator's loopback API locally. The unauthenticated local daemon listener must never be exposed to the internet, and coding-CLI subscription credentials must never be collected by the web app.

See [apps/api/src/database/quills/README.md](../apps/api/src/database/quills/README.md), [milestones](milestones/README.md), [upstream policy](upstream-policy.md), and [attribution](attribution.md).
