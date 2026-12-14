import type { ShowcaseTaskSpec } from "./kaneo-content";

// Synthetic task, comment, and time-entry fixtures for the 3 showcase Kaneo projects.

export const CORE_PLATFORM_TASKS: readonly ShowcaseTaskSpec[] = [
  {
    title: "Harden SAML 2.0 assertion clock-skew handling for Okta tenants",
    description:
      "## Context\nEnterprise IdP clocks occasionally drift by 90–180 seconds, rejecting valid SAML assertions.\n\n## Acceptance Criteria\n- Allow configurable ±300s skew tolerance per workspace OIDC/SAML registration\n- Emit structured audit log entries on rejected assertions without leaking raw XML",
    status: "in-progress",
    priority: "urgent",
    assigned: true,
    startDaysFromNow: -2,
    dueDaysFromNow: 2,
    labels: ["Security", "Enterprise"],
    comments: [
      {
        hoursAgo: 18,
        content:
          "Reproduced the 140s drift with our Okta sandbox tenant. Adding explicit `clockSkewSeconds` validation capped at 300s.",
      },
      {
        hoursAgo: 4,
        content:
          "Unit and integration tests for expired vs. skewed assertions are green locally; preparing PR review.",
      },
    ],
    timeEntries: [
      {
        daysAgo: 2,
        durationMinutes: 95,
        description: "Reproduced Okta SAML clock skew and audited verifier",
      },
      {
        daysAgo: 1,
        durationMinutes: 130,
        description: "Implemented skew tolerance and audit logging",
      },
    ],
  },
  {
    title: "Eliminate N+1 label queries on board pagination endpoint",
    description:
      "## Problem\nBoards with 250+ tasks trigger redundant label lookups when scrolling across pages.\n\n## Goal\nBatch task label hydration with a single `IN (...)` query and assert p95 latency < 120ms under `pnpm perf:queries`.",
    status: "in-review",
    priority: "high",
    assigned: true,
    startDaysFromNow: -4,
    dueDaysFromNow: 1,
    labels: ["Performance", "Bug"],
    comments: [
      {
        hoursAgo: 9,
        content:
          "EXPLAIN ANALYZE confirms index scan on `label_task_id_idx` with 18 shared buffer hits (down from 410).",
      },
    ],
    timeEntries: [
      {
        daysAgo: 3,
        durationMinutes: 110,
        description: "Profiled board pagination queries with EXPLAIN BUFFERS",
      },
    ],
  },
  {
    title: "Add cursor-based export for workspace audit logs",
    description:
      "Support streaming CSV/JSONL audit log exports for SOC 2 compliance teams without loading full history into memory.",
    status: "to-do",
    priority: "medium",
    assigned: true,
    dueDaysFromNow: 9,
    labels: ["Enterprise", "Security"],
    comments: [
      {
        hoursAgo: 30,
        content:
          "Keyset pagination on `(created_at DESC, id DESC)` matches our `admin_audit_log_workspace_created_idx` index.",
      },
    ],
    timeEntries: [],
  },
  {
    title: "Fix WebSocket reconnect duplicate toast on flaky Wi-Fi",
    description:
      "Deduplicate `QUILLS_CHANGED` and `task.updated` event IDs inside the client ring buffer when a socket reconnects within 5 seconds.",
    status: "to-do",
    priority: "medium",
    assigned: false,
    dueDaysFromNow: 6,
    labels: ["Bug"],
    comments: [],
    timeEntries: [],
  },
  {
    title: "Ship non-expiring AI reply credit ledger and billing meter",
    description:
      "Persist Creem top-up packs in `billing_ai_credit_ledger` and surface monthly included allowance + overage credits in workspace billing settings.",
    status: "done",
    priority: "high",
    assigned: true,
    startDaysFromNow: -10,
    dueDaysFromNow: -2,
    labels: ["Feature", "Enterprise"],
    comments: [
      {
        hoursAgo: 52,
        content:
          "Merged migration `0084_billing_ai_reply_credits.sql` and verified atomic overage decrement under concurrency.",
      },
    ],
    timeEntries: [
      {
        daysAgo: 6,
        durationMinutes: 180,
        description: "Implemented credit ledger schema and webhook handler",
      },
      {
        daysAgo: 4,
        durationMinutes: 75,
        description: "Added concurrency tests for overage credit deduction",
      },
    ],
  },
  {
    title: "Compress workspace archive ZIP exports asynchronously",
    description:
      "Stream workspace export bundles via background worker jobs with resumable status polling.",
    status: "done",
    priority: "low",
    assigned: true,
    startDaysFromNow: -14,
    dueDaysFromNow: -5,
    labels: ["Performance", "Feature"],
    comments: [],
    timeEntries: [
      {
        daysAgo: 9,
        durationMinutes: 120,
        description: "Switched archive pipeline to streaming ZIP writer",
      },
    ],
  },
];

export const AI_ENGINE_TASKS: readonly ShowcaseTaskSpec[] = [
  {
    title:
      "Enforce verbatim citation gate on refund and pricing decline topics",
    description:
      "## Scope\nPrevent Quinn from paraphrasing refund windows or SLA pricing commitments.\n\n## Verification\nDeterministic replay eval must reject paraphrases and allow exact cited excerpts from Help Center articles.",
    status: "in-progress",
    priority: "urgent",
    assigned: true,
    startDaysFromNow: -3,
    dueDaysFromNow: 1,
    labels: ["AI Ops", "Security"],
    comments: [
      {
        hoursAgo: 12,
        content:
          "Added 6 deterministic replay assertions covering zero-source blocks, fabricated citations, and quote-only enforcement.",
      },
    ],
    timeEntries: [
      {
        daysAgo: 2,
        durationMinutes: 140,
        description: "Built verbatim quote matcher and replay eval suite",
      },
    ],
  },
  {
    title: "Canary 10% traffic routing for assistant release bundles",
    description:
      "Bucket incoming conversations deterministically by `conversationId` hash between `live` and `canary` release bundles while preserving rollback safety.",
    status: "in-review",
    priority: "high",
    assigned: true,
    startDaysFromNow: -5,
    dueDaysFromNow: 3,
    labels: ["AI Ops", "Feature"],
    comments: [
      {
        hoursAgo: 6,
        content:
          "Canary v1.1.0 is passing all 6 guardrail checks with 98.4% grounding score on shadow replay.",
      },
    ],
    timeEntries: [
      {
        daysAgo: 3,
        durationMinutes: 165,
        description: "Implemented deterministic release bucketing and diff API",
      },
    ],
  },
  {
    title: "Add approval preview diff cards for Stripe MCP refund actions",
    description:
      "Render before/after amount, invoice ID, and customer rationale inside the Pending Actions queue before teammates approve write-tool executions.",
    status: "in-progress",
    priority: "high",
    assigned: true,
    startDaysFromNow: -2,
    dueDaysFromNow: 4,
    labels: ["AI Ops", "Enterprise"],
    comments: [
      {
        hoursAgo: 14,
        content:
          "Connected `previewDiff` payload from connector tool schema; destructive writes now always require explicit teammate confirmation.",
      },
    ],
    timeEntries: [
      {
        daysAgo: 1,
        durationMinutes: 85,
        description: "Wired connector preview diffs into approvals queue",
      },
    ],
  },
  {
    title: "Graceful budget degradation to draft mode at 100% monthly cap",
    description:
      "Automatically switch customer-facing channels from `auto` to `draft` when `assistant_budget_config.monthlyCapUsd` is reached so zero customer replies fail silently.",
    status: "done",
    priority: "high",
    assigned: true,
    startDaysFromNow: -11,
    dueDaysFromNow: -3,
    labels: ["AI Ops", "Performance"],
    comments: [
      {
        hoursAgo: 72,
        content:
          "Advisory lock reservation verified under parallel burst tests; budget alerts trigger cleanly at 80% threshold.",
      },
    ],
    timeEntries: [
      {
        daysAgo: 7,
        durationMinutes: 150,
        description:
          "Implemented transactional AI budget reservation and degradation",
      },
    ],
  },
  {
    title: "Surface guidance rule hit counts from 90-day AI usage telemetry",
    description:
      "Aggregate `metadata.guidanceRuleIds` in `ai_usage_log` so support leads can prune unused prompt rules.",
    status: "to-do",
    priority: "medium",
    assigned: true,
    dueDaysFromNow: 8,
    labels: ["AI Ops", "Feature"],
    comments: [],
    timeEntries: [],
  },
  {
    title: "Tune voice AI turn-end silence detector for noisy mobile lines",
    description:
      "Reduce premature agent interruptions on cellular audio streams by adding adaptive VAD hangover.",
    status: "to-do",
    priority: "low",
    assigned: false,
    dueDaysFromNow: 14,
    labels: ["AI Ops", "Performance"],
    comments: [],
    timeEntries: [],
  },
];
