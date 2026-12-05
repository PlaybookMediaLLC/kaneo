# Delivery milestones

This is the dependency-ordered roadmap for the feedback-to-implementation product for **independent software founders**. GitHub links below point to **milestone tracking issues** (parent trackers).

## Roadmap

| ID | Milestone | Tracker | Status | Dependency | Exit condition |
| --- | --- | --- | --- | --- | --- |
| M0 | Repository foundation and upstream boundaries | [#6](https://github.com/PlaybookMediaLLC/kaneo/issues/6) | Complete | None | Docs, directory ownership, license/brand rules, and upstream policy approved |
| M1 | Feedback product parity: portal, boards, roadmap, changelog, widget, headless API/MCP, Slack/AI analysis, conversations | [#7](https://github.com/PlaybookMediaLLC/kaneo/issues/7) | Complete | M0 | Customer submits feedback, founder analyzes demand, and Slack/portal/widget flows pass security and E2E checks |
| M2 | Triage, decisions, and Kaneo task linkage | [#8](https://github.com/PlaybookMediaLLC/kaneo/issues/8) | Complete | M1 | Founder reviews feedback and links it to canonical Kaneo tasks without losing evidence |
| M3 | GitHub handoff and unmodified Orchestrator intake | [#9](https://github.com/PlaybookMediaLLC/kaneo/issues/9) | Complete (M6 integrated) | M2 | Founder approval reuses or creates one actionable GitHub issue with configured intake label/assignee; unmodified Orchestrator discovers it without source patches |
| M4 | Feedback-aware MCP and API integrations | [#10](https://github.com/PlaybookMediaLLC/kaneo/issues/10) | Complete | M2 | Authorized MCP/API clients read feedback, releases, and work context without credential sharing |
| M5 | Verified releases and customer close-the-loop | [#11](https://github.com/PlaybookMediaLLC/kaneo/issues/11) | Complete (M6 UI/privacy hardened) | M3 | Deployment/release evidence drafts a changelog and notifies requesters once after explicit founder approval |
| M6 | Founder onboarding, brand, and launch readiness | [#12](https://github.com/PlaybookMediaLLC/kaneo/issues/12) | Launch readiness | M1–M5 | Founder completes the full loop with presets, white-label & verified sending domains (#95), hardened custom roles & default-deny limited collaborators (#94), feedback admin audit projection (#126), confirmed ownership transfer (#121), commercial notices, WCAG 2.2 AA conformance, Mintlify docs, and 2-container single-instance E2E verification |
| M7 | Optional direct runner bridge and managed execution | [#13](https://github.com/PlaybookMediaLLC/kaneo/issues/13) | Deferred (demand-gated) | M3–M6 and demand | Only if needed: outbound-only local companion, live session controls, and/or bounded cloud execution |

## M6 scope notes

- **In-scope Milestone 7 (`M6`) issues:** `#12` (parent launch readiness), `#95` (white-label controls, raster widget icon, and custom email sending domains), `#94` (custom roles hardening and static default-deny `limited_collaborator` per-item sharing), `#126` (durable feedback admin audit log projection), and `#121` (two-step agency workspace ownership transfer).
- **Moved out of M6:** `#93` (`M6-01`) and `#127` (`M6-05`) moved to **Milestone 10 (`M9 — Fernand support-desk parity`)** on 2026-11-17.
- **Single-instance self-hosted invariant:** Every M1–M6 feature works cleanly with `REDIS_URL` unset and zero external managed control planes.

## Sequencing principles

M1 and M2 deliver full product value without coding agents. M3/M6 ship the lowest-maintenance automation path: **founder-approved task -> synced GitHub issue + `[bot]` brief comment -> unmodified, locally installed Orchestrator**. M5/M6 mark a feature *released* only after deployment evidence or explicit founder verification. M7 remains intentionally deferred and is **not** required for launch.

Keep the original Kaneo project-management engine upstream-owned. Do not patch Orchestrator. Read [architecture](../architecture.md), [upstream policy](../upstream-policy.md), and [attribution](../attribution.md) before starting new milestone work.

## Definition of done for implementation PRs

Each feature PR must document its data/permission boundary and APIs, authorization and tenancy behavior, expand-only schema migrations (keeping Kaneo `drizzle/` and Quills `drizzle/quills/` separate), automated tests (unit, integration, perf budgets, and browser E2E as appropriate), branding/licensing compliance (`pnpm branding:check && pnpm branding:release`), migration/rollback considerations, upstream compatibility, and direct verification evidence.
