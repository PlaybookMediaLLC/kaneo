# Orchestrator integration

**Status:** Active (unmodified external integration via GitHub issue intake). **Milestones:** [M3](https://github.com/PlaybookMediaLLC/kaneo/issues/9), [M6](https://github.com/PlaybookMediaLLC/kaneo/issues/12), optional [M7](https://github.com/PlaybookMediaLLC/kaneo/issues/13).

Connects Playbook's feedback-to-delivery workflow with the **unmodified official [Orchestrator.inc](https://github.com/OrchestratorInc/agent-orchestrator)** desktop/daemon application (Apache License, Version 2.0) through its native GitHub issue-intake capability.

## Launch-ready integration contract

- **Zero forks or patches:** Founders download and install the official Orchestrator release independently, connect their repository, authenticate GitHub and their local coding CLI (Claude Code, Codex, or OpenCode), and opt into GitHub issue intake.
- **Playbook-owned intake adapter:** Per-project settings (`quills.github_agent_intake_configs`) and idempotent handoff runs (`quills.github_agent_intake_runs`) live in `apps/api/src/quills/agent-intake/` (see [`integrations/github-agent-intake/README.md`](../github-agent-intake/README.md)).
- **Explicit intake trigger:** Approving a task applies the project's configured `intakeLabel` (default `agent-ready`) and optional `intakeAssignee` to the synced GitHub issue (reusing any existing linked issue) and posts the founder-approved, PII-scrubbed implementation brief as a GitHub App `[bot]` comment.
- **Truthful run states:**
  - `awaiting_runner`: GitHub issue is labeled/assigned and waiting for an online local Orchestrator installation to pick it up.
  - `pr_opened`: Real GitHub pull-request evidence linked to the task/issue arrived.
  - `merged`: Linked pull request merged (still requires deployment or founder verification in Verified Releases before customer notification).
  - `canceled`: Founder canceled the handoff; both `intakeLabel` and `intakeAssignee` are removed on GitHub so Orchestrator does not rediscover the issue.
  - `failed`: Handoff could not complete (for example, GitHub rejected a non-assignable user or repository permissions changed).
- **Customer-facing setup guide:** See [`apps/docs/quills/orchestrator-intake.mdx`](../../apps/docs/quills/orchestrator-intake.mdx) for step-by-step setup, compatibility checklist, and troubleshooting.

## Compatibility checklist

1. Install an official release of [Orchestrator](https://github.com/OrchestratorInc/agent-orchestrator) that supports GitHub issue tracker intake.
2. Authenticate GitHub and your chosen local coding CLI directly on your workstation.
3. Connect the same GitHub repository to your workspace project using the GitHub integration.
4. Configure matching intake filters in Orchestrator (`label` and optional `assignee`) to match `GET/PUT /quills/{workspaceId}/agent-intake/projects/{projectId}`.
5. Confirm that canceling a run in the workspace removes the intake label and assignee on GitHub.

## Security & attribution boundaries

- Orchestrator's branding, Apache-2.0 license, and upstream documentation remain untouched; Playbook does not represent itself as the Orchestrator vendor or redistribute Orchestrator binaries or its private cloud submodule (see root [`NOTICE`](../../NOTICE) and [`docs/attribution.md`](../../docs/attribution.md)).
- Never expose Orchestrator's local primary HTTP daemon listener to the public internet.
- Never store or transmit a user's Claude Code, Codex, or OpenCode subscription credentials through the web app.

## Optional M7 local companion (deferred unless demanded)

If live session logs, follow-up prompts, or remote stop/retry are later demanded, a separate Playbook-owned local companion would connect outbound to the API and talk only to Orchestrator's local loopback interface without forking the upstream engine. See [`vendor/orchestrator/README.md`](../../vendor/orchestrator/README.md).
