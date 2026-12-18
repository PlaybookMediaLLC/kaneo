import type {
  MacroAction,
  MacroScope,
} from "../../../database/quills/schema/macros";
import type { WorkflowStatus } from "../../../database/quills/schema/workflows";

export interface OpsRefs {
  actorPrincipalId: string;
  billingTeamId: string;
  platformTeamId: string;
  tags: Record<string, string>;
}

export interface MacroSeed {
  name: string;
  body: string;
  scope: MacroScope;
  actions: MacroAction[];
}

export interface WorkflowSeed {
  name: string;
  status: WorkflowStatus;
  sortOrder: number;
  triggerType: string;
  graph: Record<string, unknown>;
  runActions: string[];
}

const MACRO_SPECS = [
  {
    key: "refund",
    name: "Billing Refund Confirmation",
    scope: "support" as const,
    body: "Hi {firstName},\n\nWe have approved your refund request for **{conversationTitle}**. The prorated credit has been issued to your original payment method and will appear within 5–7 business days.\n\nA copy of the updated receipt has been sent to {email}.",
  },
  {
    key: "har",
    name: "Request Browser HAR & Logs",
    scope: "support" as const,
    body: "Hi {firstName},\n\nTo help our engineers pinpoint **{conversationTitle}**, please share a browser HAR capture:\n\n1. Open DevTools (`F12`) -> **Network**.\n2. Check **Preserve log** and reproduce the issue.\n3. Right-click and choose **Save all as HAR with content**.",
  },
  {
    key: "sso",
    name: "Enterprise SSO Onboarding Guide",
    scope: "both" as const,
    body: "Hi {firstName},\n\nWelcome to Enterprise SSO onboarding! Open **Workspace Settings -> Security -> Single Sign-On**, copy the ACS URL and Entity ID into Okta or Entra ID, and upload your metadata XML. I have assigned this thread to myself so we can test together.",
  },
  {
    key: "escalate",
    name: "Escalate to Platform Engineering",
    scope: "support" as const,
    body: "Hi {firstName},\n\nThank you for the repro details on **{conversationTitle}**. I have escalated this to Platform Engineering on-call with full request traces. We will share our next update within 30 minutes.",
  },
  {
    key: "incident",
    name: "Status Incident Resolution Update",
    scope: "both" as const,
    body: "Hi {firstName},\n\nThe service degradation affecting **{conversationTitle}** is fully resolved and all systems are operational on our Status Page. Queued webhooks have been replayed automatically.",
  },
  {
    key: "closing",
    name: "CSAT & Closing Summary",
    scope: "support" as const,
    body: "Hi {firstName},\n\nGlad we could resolve **{conversationTitle}**! I am closing this conversation for now — reply anytime to reopen. We would love a quick rating on how we did today.",
  },
] as const;

function actionsForMacro(
  key: (typeof MACRO_SPECS)[number]["key"],
  refs: OpsRefs,
): MacroAction[] {
  const map: Record<(typeof MACRO_SPECS)[number]["key"], MacroAction[]> = {
    refund: [
      { type: "add_tag", tagId: refs.tags["Billing Refund"]! },
      { type: "assign_team", teamId: refs.billingTeamId },
      { type: "set_priority", priority: "medium" },
      { type: "set_attribute", key: "refund_status", value: "approved" },
    ],
    har: [
      { type: "add_tag", tagId: refs.tags["Bug Escalation"]! },
      { type: "snooze", preset: "until_reply" },
    ],
    sso: [
      { type: "add_tag", tagId: refs.tags["Enterprise SSO"]! },
      { type: "set_priority", priority: "high" },
      { type: "assign_agent", principalId: refs.actorPrincipalId },
    ],
    escalate: [
      { type: "assign_team", teamId: refs.platformTeamId },
      { type: "add_tag", tagId: refs.tags["Bug Escalation"]! },
      { type: "set_priority", priority: "urgent" },
    ],
    incident: [
      { type: "add_tag", tagId: refs.tags["Status Incident"]! },
      { type: "set_priority", priority: "low" },
    ],
    closing: [
      { type: "add_tag", tagId: refs.tags["Follow Up"]! },
      { type: "close" },
    ],
  };
  return map[key];
}

export function buildMacroSeeds(refs: OpsRefs): MacroSeed[] {
  return MACRO_SPECS.map((spec) => ({
    name: spec.name,
    scope: spec.scope,
    body: spec.body,
    actions: actionsForMacro(spec.key, refs),
  }));
}

const VIP_BRANCH_NODE = {
  id: "route-tier",
  type: "branch",
  branches: [
    {
      key: "sev1_outage",
      condition: {
        all: [
          {
            field: "message.body",
            op: "contains_any",
            values: ["outage", "production down", "sev1", "sso"],
          },
          { field: "conversation.priority", op: "neq", value: "urgent" },
        ],
      },
    },
    {
      key: "vip_email",
      condition: { field: "conversation.channel", op: "eq", value: "email" },
    },
  ],
};

const VIP_EDGES = [
  { from: "trigger", to: "route-tier" },
  { from: "route-tier", to: "set-urgent", branch: "sev1_outage" },
  { from: "set-urgent", to: "assign-platform" },
  { from: "assign-platform", to: "tag-vip-urgent" },
  { from: "route-tier", to: "set-high", branch: "vip_email" },
  { from: "set-high", to: "assign-owner" },
  { from: "assign-owner", to: "tag-vip-email" },
];

function buildVipWorkflow(refs: OpsRefs): WorkflowSeed {
  const nodes = [
    { id: "trigger", type: "trigger" },
    VIP_BRANCH_NODE,
    {
      id: "set-urgent",
      type: "action",
      action: { type: "set_priority", priority: "urgent" },
    },
    {
      id: "assign-platform",
      type: "action",
      action: { type: "assign_team", teamId: refs.platformTeamId },
    },
    {
      id: "tag-vip-urgent",
      type: "action",
      action: { type: "add_tag", tagId: refs.tags.VIP! },
    },
    {
      id: "set-high",
      type: "action",
      action: { type: "set_priority", priority: "high" },
    },
    {
      id: "assign-owner",
      type: "action",
      action: { type: "assign_agent", principalId: refs.actorPrincipalId },
    },
    {
      id: "tag-vip-email",
      type: "action",
      action: { type: "add_tag", tagId: refs.tags.VIP! },
    },
  ];
  return {
    name: "VIP Ticket Auto-Triage & Escalation",
    status: "live",
    sortOrder: 0,
    triggerType: "message.created",
    runActions: ["action:set_priority", "action:assign_team", "action:add_tag"],
    graph: { nodes, edges: VIP_EDGES },
  };
}

function buildBillingWorkflow(refs: OpsRefs): WorkflowSeed {
  return {
    name: "Billing Refund AI Approval Flow",
    status: "live",
    sortOrder: 1,
    triggerType: "message.created",
    runActions: ["action:add_tag", "action:assign_team", "action:set_priority"],
    graph: {
      nodes: [
        { id: "trigger", type: "trigger" },
        {
          id: "match-billing",
          type: "condition",
          condition: {
            all: [
              { field: "message.sender", op: "eq", value: "visitor" },
              {
                field: "message.body",
                op: "contains_any",
                values: ["refund", "chargeback", "invoice", "proration"],
              },
            ],
          },
        },
        {
          id: "tag-refund",
          type: "action",
          action: { type: "add_tag", tagId: refs.tags["Billing Refund"]! },
        },
        {
          id: "route-billing",
          type: "action",
          action: { type: "assign_team", teamId: refs.billingTeamId },
        },
        {
          id: "prioritize-billing",
          type: "action",
          action: { type: "set_priority", priority: "high" },
        },
      ],
      edges: [
        { from: "trigger", to: "match-billing" },
        { from: "match-billing", to: "tag-refund" },
        { from: "tag-refund", to: "route-billing" },
        { from: "route-billing", to: "prioritize-billing" },
      ],
    },
  };
}

function buildStaleWorkflow(refs: OpsRefs): WorkflowSeed {
  return {
    name: "Stale Conversation 48h Follow-Up",
    status: "paused",
    sortOrder: 2,
    triggerType: "conversation.status_changed",
    runActions: ["action:add_tag", "action:snooze"],
    graph: {
      nodes: [
        { id: "trigger", type: "trigger" },
        {
          id: "check-open",
          type: "condition",
          condition: {
            all: [
              { field: "conversation.status", op: "eq", value: "open" },
              { field: "conversation.priority", op: "neq", value: "urgent" },
            ],
          },
        },
        {
          id: "tag-followup",
          type: "action",
          action: { type: "add_tag", tagId: refs.tags["Follow Up"]! },
        },
        {
          id: "snooze-48h",
          type: "action",
          action: { type: "snooze", seconds: 172800 },
        },
      ],
      edges: [
        { from: "trigger", to: "check-open" },
        { from: "check-open", to: "tag-followup" },
        { from: "tag-followup", to: "snooze-48h" },
      ],
    },
  };
}

export function buildWorkflowSeeds(refs: OpsRefs): WorkflowSeed[] {
  return [
    buildVipWorkflow(refs),
    buildBillingWorkflow(refs),
    buildStaleWorkflow(refs),
  ];
}
