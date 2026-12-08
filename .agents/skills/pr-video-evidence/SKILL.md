---
name: pr-video-evidence
description: >
  Use for substantive implementation tasks and pull requests (including review
  corrections). Produce independent engineering review plus narrated video
  evidence (for user-visible UI flows) or structured non-demonstrable
  verification artifacts (for backend/infra changes) before marking a pull
  request ready for review.
---

# Independent Review & Narrated PR Video Evidence

## 1. Objective

Enable asynchronous engineering review without requiring reviewers to check out
branches or manually reproduce workflows. Every substantive implementation must
include:

1. An **independent engineering review** (never sole-authored by the
   implementing agent).
2. **Real-app verification evidence** tied to the exact commit SHA:
   - **UI / user-visible flows (`mode: "video"`):** concise narrated,
     visually annotated 1920×1080 @ 30 fps MP4 (H.264 + AAC, Kokoro TTS default)
     generated via `pnpm devx:video-evidence`.
   - **Backend, CI, schema, or library-only changes (`mode: "non-demonstrable"`
     or terminal recording):** real test execution, API/DB assertions, and
     documented non-demonstrable justification when no UI surface changed.

## 2. Independent Engineering Review

Before declaring work ready for review, dispatch independent review checks
matching the touched domain (review-only subagents must never recursively start
this workflow):

| Domain Touched | Required Review Check | Source in This Repo |
|---|---|---|
| All code changes | Correctness, safety, production load, test rigor & simplicity | `.agents/skills/ponytail-review/SKILL.md` |
| API / Quills / DB boundaries | Tenant isolation, RLS, permissions, outbox & migration contract | `apps/api/AGENTS.md` |
| Frontend animations & motion | Motion craft, restraint, interruptibility & reduced-motion | `.agents/skills/review-animations/SKILL.md` |
| UI components | coss / Base UI idioms, accessibility & static i18n keys | `.agents/skills/coss/SKILL.md` |
| Migrations & guardrails | Expand-only safety, RLS, golden paths & architectural laws | `docs/guardrails.md`, `docs/adr/README.md` |

Fix all blocking findings and submit fixes for independent re-review.

## 3. Automated Checks Before Recording

Run applicable checks from the repository root before recording:

```bash
pnpm guardrails
pnpm verify:golden-paths
pnpm lint
pnpm typecheck
pnpm test
```

For API / Quills changes, also run `pnpm --filter @kaneo/api test:quills` with
`QUILLS_TEST_DATABASE_URL` set to a disposable `quills_*` database, plus
`pnpm openapi:check` if routes or schemas changed.

## 4. Generating Video Evidence (UI Flows)

Start the actual application with seeded test fixtures (for example,
`pnpm dev:demo`) — never mock away auth, permissions, or persistence, and never
use production credentials or customer data.

Generate the recording and captions using the repository pipeline:

```bash
pnpm devx:video-evidence -- --help
```

- Output format: 1920×1080 @ 30 fps, H.264 + AAC, local Kokoro TTS default.
- Never commit `.mp4`, `.mov`, `.webm`, `.wav`, `.mp3`, `trace.zip`, or files
  under `.cache/pr-video-evidence/` (enforced by
  `scripts/pr-video-evidence/validate-pr.mjs`).
- Verify readability, audio-action synchronization, and every acceptance
  criterion before sharing the externally accessible `https://` URL.

## 5. PR Description Manifest & Validation

Include the structured `pr-video-evidence` JSON manifest expected by
`scripts/pr-video-evidence/validate-pr.mjs` and `.github/workflows/pr-video-evidence.yml`
with the exact repository, branch, 40-char commit SHA, UTC capture timestamp,
independent review summary (`soleAuthorReview: false`, `blockingOpen: 0`),
acceptance criteria, and assertion results.

Validate locally before opening or updating the PR:

```bash
pnpm devx:video-evidence:validate
```

## 6. Review Feedback Loop

When a reviewer comments or flags a frame:

1. Convert each comment into a concrete acceptance criterion.
2. Implement fixes and re-run applicable independent review and automated tests.
3. Re-record against the new commit SHA (never reuse a stale commit's recording).
4. Explicitly report which comments are resolved vs. outstanding.
