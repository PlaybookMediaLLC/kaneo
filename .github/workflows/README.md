# CI and upstream automation

Active fork workflows on GitHub-hosted runners (no upstream-only runner or secret dependencies):

- `ci.yml` — quality (`guardrails:all`, lint, i18n, OpenAPI), unit tests, typecheck, build, and 2-container Chromium E2E (`smoke`).
- `branding.yml` — public branding tests, source/asset check, and `branding:release` on PRs and pushes to `staging` and `main`.
- `quills-database.yml` — real PostgreSQL (`pgvector`) migrations, RLS isolation, and sharded route contract suite.
- `quills-web.yml` — Quills web conformance rules (`scripts/quills-web/cli.mjs verify`), contract tests, and typecheck.
- `latency-budget.yml` — static guardrails, gzip bundle budgets (`@quills/widget` and `apps/web`), PostgreSQL `EXPLAIN` query plans, and API latency budgets.
- `widget-perf.yml` — widget facade bundle ceiling (`<= 15 KB` gzipped).
- `pr-video-evidence.yml` — validates narrated PR video evidence and independent engineering review metadata.
- `upstream-kaneo.yml` — nightly check of `usekaneo/kaneo`, opening a reviewable sync PR into `staging` (never force-pushing or auto-merging).
- `desktop.yml`, `desktop-update-feed.yml`, `backup-restore-drill.yml`, `ai-eval.yml`, `release.yml` — release, desktop, restore drill, and AI evaluation workflows.

Upstream-only workflows (`auto-assign.yml`, `contribution-eligibility.yml`, `issue-notify.yml`, `issue-priority.yml`, `release-notify.yml`, `update-contributors.yml`, `publish-cli.yml` release/Homebrew, and npm publish jobs unless opted in via repository variables) are explicitly gated to `github.repository == 'usekaneo/kaneo'`.

See [upstream policy](../../docs/upstream-policy.md) and [milestones](../../docs/milestones/README.md).
