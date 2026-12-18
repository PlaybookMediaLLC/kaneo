import type { ActionPreviewDiff } from "../../../database/quills/schema/assistant-pending-actions";

// Synthetic pending action approvals and AI usage telemetry for the demo workspace.

export interface PendingActionTemplate {
  toolName: string;
  args: Record<string, unknown>;
  summary: string;
  skillName: string;
  originRole: "customer_support" | "copilot_qa" | "workspace_assistant";
  status: "proposed" | "approved" | "rejected";
  proposedHoursAgo: number;
  decidedHoursAgo?: number;
  decisionReason?: string;
  buildPreview: (conversationId: string | null) => ActionPreviewDiff;
}

export const SHOWCASE_PENDING_ACTIONS: readonly PendingActionTemplate[] = [
  {
    toolName: "set_conversation_priority",
    args: { priority: "urgent" },
    summary:
      "Escalate conversation priority to urgent after enterprise SAML SSO login failure",
    skillName: "SSO / SAML Login Troubleshooting",
    originRole: "customer_support",
    status: "proposed",
    proposedHoursAgo: 1,
    buildPreview: (conversationId) => ({
      targetType: "conversation",
      targetId: conversationId,
      fields: [{ field: "priority", before: "high", after: "urgent" }],
      recordCount: 1,
    }),
  },
  {
    toolName: "add_private_note",
    args: {
      content:
        "Verified invoice INV-2026-4819 is within the 14-day refund window ($149.00 Growth renewal). Recommend approving full proration credit via Stripe Billing MCP.",
    },
    summary:
      "Add billing verification summary note for 14-day refund policy review",
    skillName: "Billing Refund & Proration Policy",
    originRole: "copilot_qa",
    status: "proposed",
    proposedHoursAgo: 2,
    buildPreview: (conversationId) => ({
      targetType: "conversation",
      targetId: conversationId,
      fields: [
        {
          field: "privateNote",
          before: null,
          after:
            "Verified invoice INV-2026-4819 is within the 14-day refund window ($149.00 Growth renewal).",
        },
      ],
      recordCount: 1,
    }),
  },
  {
    toolName: "connector_stripe-billing__issue_refund",
    args: {
      invoiceId: "INV-2026-4702",
      amountCents: 4900,
      reason: "Duplicate seat charge reversed per 14-day billing refund policy",
    },
    summary: "Issue $49.00 Stripe refund on duplicate invoice INV-2026-4702",
    skillName: "Billing Refund & Proration Policy",
    originRole: "copilot_qa",
    status: "approved",
    proposedHoursAgo: 6,
    decidedHoursAgo: 4,
    buildPreview: () => ({
      targetType: "connector",
      targetId: "INV-2026-4702",
      fields: [
        { field: "refundAmountUsd", before: 0, after: 49 },
        { field: "invoiceStatus", before: "paid", after: "refunded_partial" },
      ],
      recordCount: 1,
    }),
  },
  {
    toolName: "set_conversation_status",
    args: { status: "closed" },
    summary: "Close webhook rate-limit thread after sharing retry guidance",
    skillName: "API Rate Limit & Webhook Debugging",
    originRole: "customer_support",
    status: "rejected",
    proposedHoursAgo: 10,
    decidedHoursAgo: 8,
    decisionReason:
      "Waiting for customer to confirm webhook signature verification passes in staging.",
    buildPreview: (conversationId) => ({
      targetType: "conversation",
      targetId: conversationId,
      fields: [{ field: "status", before: "open", after: "closed" }],
      recordCount: 1,
    }),
  },
];

export interface UsageLogTemplate {
  pipelineStep: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: string;
  durationMs: number;
  hoursAgo: number;
  channel: string;
  status: "success" | "error";
}

type UsageTuple = readonly [
  string,
  string,
  number,
  number,
  string,
  number,
  number,
  string,
  "success" | "error",
];

const USAGE_TUPLES: readonly UsageTuple[] = [
  [
    "customer_agent",
    "gpt-4o",
    2450,
    480,
    "0.010925",
    1240,
    1,
    "widget",
    "success",
  ],
  [
    "customer_agent",
    "gpt-4o-mini",
    1820,
    310,
    "0.000459",
    620,
    3,
    "messenger",
    "success",
  ],
  [
    "copilot",
    "claude-3-5-sonnet",
    3600,
    640,
    "0.020400",
    1680,
    5,
    "email",
    "success",
  ],
  [
    "qa_grader",
    "gemini-2.5-flash",
    2950,
    410,
    "0.000689",
    740,
    8,
    "widget",
    "success",
  ],
  [
    "operator",
    "claude-3-5-sonnet",
    5120,
    980,
    "0.030060",
    2210,
    14,
    "slack",
    "success",
  ],
  [
    "customer_agent",
    "gpt-4o",
    2780,
    520,
    "0.012150",
    1380,
    22,
    "email",
    "success",
  ],
  [
    "copilot_transform",
    "gpt-4o-mini",
    960,
    240,
    "0.000288",
    490,
    28,
    "messenger",
    "success",
  ],
  [
    "conversation_summary",
    "gemini-2.5-flash",
    3140,
    280,
    "0.000639",
    610,
    36,
    "whatsapp",
    "success",
  ],
  [
    "customer_agent",
    "gpt-4o",
    2190,
    430,
    "0.009775",
    1190,
    47,
    "discord",
    "success",
  ],
  [
    "qa_grader",
    "gemini-2.5-flash",
    2680,
    390,
    "0.000636",
    710,
    58,
    "email",
    "success",
  ],
  [
    "copilot",
    "claude-3-5-sonnet",
    4120,
    710,
    "0.023010",
    1840,
    72,
    "widget",
    "success",
  ],
  [
    "operator",
    "claude-3-5-sonnet",
    4680,
    890,
    "0.027390",
    2050,
    86,
    "web",
    "success",
  ],
  [
    "customer_agent",
    "gpt-4o-mini",
    1640,
    295,
    "0.000423",
    580,
    102,
    "widget",
    "success",
  ],
  [
    "customer_agent",
    "gpt-4o",
    2910,
    540,
    "0.012675",
    1410,
    118,
    "whatsapp",
    "success",
  ],
  [
    "qa_grader",
    "gemini-2.5-flash",
    3020,
    435,
    "0.000714",
    770,
    130,
    "messenger",
    "success",
  ],
  ["copilot", "gpt-4o", 3340, 590, "0.014250", 1520, 142, "email", "success"],
  [
    "customer_agent",
    "gpt-4o",
    1420,
    0,
    "0.003550",
    2410,
    151,
    "voice",
    "error",
  ],
  ["operator", "gpt-4o", 4850, 810, "0.020225", 1940, 160, "slack", "success"],
];

export const SHOWCASE_USAGE_LOGS: readonly UsageLogTemplate[] =
  USAGE_TUPLES.map(
    ([
      pipelineStep,
      model,
      inputTokens,
      outputTokens,
      costUsd,
      durationMs,
      hoursAgo,
      channel,
      status,
    ]) => ({
      pipelineStep,
      model,
      inputTokens,
      outputTokens,
      costUsd,
      durationMs,
      hoursAgo,
      channel,
      status,
    }),
  );
