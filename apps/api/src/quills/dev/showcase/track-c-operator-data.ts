import type {
  OperatorMessageRole,
  OperatorProposalAction,
  OperatorProposalStatus,
  OperatorProposalTargetType,
  OperatorThreadSource,
} from "../../../database/quills/schema/operator";

export interface OperatorThreadSpec {
  title: string;
  source: OperatorThreadSource;
  externalChannelRef?: string;
  createdHoursAgo: number;
  lastMsgHoursAgo: number;
}

export const OPERATOR_THREAD_SPECS: [
  OperatorThreadSpec,
  OperatorThreadSpec,
  OperatorThreadSpec,
] = [
  {
    title: "Investigate billing refund escalation spike",
    source: "web",
    createdHoursAgo: 14,
    lastMsgHoursAgo: 2,
  },
  {
    title: "Draft SAML SSO troubleshooting skill from top tickets",
    source: "slack",
    externalChannelRef: "#support-ops",
    createdHoursAgo: 24,
    lastMsgHoursAgo: 5,
  },
  {
    title: "Optimize Enterprise P1 SLA routing & QA guardrails",
    source: "web",
    createdHoursAgo: 36,
    lastMsgHoursAgo: 10,
  },
];

export type EvidenceKey = "qa1" | "qa2" | "kb";

export const OPERATOR_MESSAGE_SPECS: Array<{
  threadIdx: 0 | 1 | 2;
  role: OperatorMessageRole;
  hoursAgo: number;
  evidenceKeys: EvidenceKey[];
  content: string;
}> = [
  {
    threadIdx: 0,
    role: "user",
    hoursAgo: 14,
    evidenceKeys: [],
    content:
      "Why did billing refund escalations jump this week across Messenger and Voice?",
  },
  {
    threadIdx: 0,
    role: "operator",
    hoursAgo: 13,
    evidenceKeys: ["qa1", "kb"],
    content:
      "Operational snapshot (14d): refund & proration inquiries accounted for 41% of escalations. Two AI drafts promised credits above the $500 approval threshold because the Help Center billing article lacks proration examples.",
  },
  {
    threadIdx: 0,
    role: "user",
    hoursAgo: 3,
    evidenceKeys: [],
    content:
      "Draft a KB update proposal with concrete proration examples and a stricter refund guidance rule.",
  },
  {
    threadIdx: 0,
    role: "operator",
    hoursAgo: 2,
    evidenceKeys: ["qa1", "kb"],
    content:
      "Prepared two reviewable proposals: an updated Help Center billing guide (pending review) and a refund verification guidance rule (already applied after passing QA regression cases).",
  },
  {
    threadIdx: 1,
    role: "user",
    hoursAgo: 24,
    evidenceKeys: [],
    content:
      "Summarize the top Okta SAML failures from the last 14 days and propose an Agent Skill.",
  },
  {
    threadIdx: 1,
    role: "operator",
    hoursAgo: 23,
    evidenceKeys: ["qa2"],
    content:
      "Analysis of 9 SSO tickets (including 2 Voice handoffs) shows 78% stem from expired X.509 certificates or mismatched ACS URLs. One flagged QA evaluation cited a deprecated callback path.",
  },
  {
    threadIdx: 1,
    role: "user",
    hoursAgo: 6,
    evidenceKeys: [],
    content:
      "Create a pending Agent Skill proposal for SAML SSO troubleshooting so we can review the diff.",
  },
  {
    threadIdx: 1,
    role: "operator",
    hoursAgo: 5,
    evidenceKeys: ["qa2"],
    content:
      'Drafted proposal "Create SAML SSO & Okta Troubleshooting Skill" targeting `agent_skill` (`create`) with verified ACS URL checks and security escalation triggers.',
  },
  {
    threadIdx: 2,
    role: "user",
    hoursAgo: 36,
    evidenceKeys: [],
    content:
      "How are our Enterprise P1 SLA targets holding up alongside Voice AI handoffs?",
  },
  {
    threadIdx: 2,
    role: "operator",
    hoursAgo: 35,
    evidenceKeys: ["qa1", "qa2"],
    content:
      "Enterprise P1 first-response attainment is 96.4% (median 7m). Voice warm handoffs average 3m02s before transfer; auto-closing unresponsive voice escalations was rejected to preserve white-glove follow-up.",
  },
  {
    threadIdx: 2,
    role: "user",
    hoursAgo: 11,
    evidenceKeys: [],
    content:
      "Good call keeping human follow-up on Sev-1 voice calls. Let us keep monitoring QA pass rate daily.",
  },
  {
    threadIdx: 2,
    role: "operator",
    hoursAgo: 10,
    evidenceKeys: ["qa1"],
    content:
      "Confirmed. Daily QA scorecards remain active across all 9 channels and any critical failure automatically surfaces in the QA Review Queue.",
  },
];

export const STATIC_OPERATOR_PROPOSALS: Array<{
  threadIdx: 0 | 1 | 2;
  targetType: OperatorProposalTargetType;
  action: OperatorProposalAction;
  title: string;
  rationale: string;
  diffAfter: Record<string, unknown>;
  evidenceKeys: EvidenceKey[];
  status: OperatorProposalStatus;
  reviewNote: string | null;
  reviewedHoursAgo: number | null;
  createdHoursAgo: number;
}> = [
  {
    threadIdx: 1,
    targetType: "agent_skill",
    action: "create",
    title: "Create SAML SSO & Okta Troubleshooting Skill",
    rationale:
      "78% of recent SSO escalations involved Okta X.509 certificate rotation or ACS URL mismatches; codifying verified checks cuts tier-3 handoffs.",
    diffAfter: {
      name: "SAML SSO Troubleshooting",
      whenToUse:
        "Customer reports SAML 2.0, Okta, or Entra ID login errors, signature mismatches, or certificate expiry.",
      instructions:
        "1. Confirm workspace ACS URL and Entity ID match Settings > Security > SSO.\n2. Verify IdP metadata XML was re-uploaded after any X.509 certificate rotation.\n3. Check NameID email format and clock skew before escalating to Security.",
      assignments: { agent: true, copilot: true },
      allowedTools: ["search_help_center", "create_ticket"],
      enabled: true,
    },
    evidenceKeys: ["qa2"],
    status: "pending",
    reviewNote: null,
    reviewedHoursAgo: null,
    createdHoursAgo: 5,
  },
  {
    threadIdx: 0,
    targetType: "assistant_guidance",
    action: "create",
    title: "Require Refund Policy Verification Before Promising Credits",
    rationale:
      "Prevents autonomous replies from promising refunds above the $500 self-service threshold without finance review.",
    diffAfter: {
      name: "Verify refund approval window",
      appliesWhen:
        "Customer requests a billing refund, duplicate charge reversal, or SLA credit.",
      instruction:
        "Confirm invoice age and plan tier against the refund policy. Never promise credits over $500; escalate to Billing & Finance.",
      agent: "agent",
      enabled: true,
    },
    evidenceKeys: ["qa1"],
    status: "applied",
    reviewNote:
      "Approved after verifying 100% pass rate on billing QA regression cases.",
    reviewedHoursAgo: 6,
    createdHoursAgo: 12,
  },
  {
    threadIdx: 2,
    targetType: "assistant_guidance",
    action: "create",
    title: "Auto-Close Unresponsive Voice Escalations After 12 Hours",
    rationale:
      "Candidate proposal to reduce open voice queue aging on unanswered outbound callbacks.",
    diffAfter: {
      name: "Auto-close voice escalations",
      appliesWhen:
        "Voice handoff thread has no customer response for 12 hours.",
      instruction:
        "Automatically close the escalation thread with a voicemail summary note.",
      agent: "agent",
      enabled: true,
    },
    evidenceKeys: ["qa2"],
    status: "rejected",
    reviewNote:
      "Too aggressive for enterprise Sev-1 accounts — keep human warm follow-up.",
    reviewedHoursAgo: 18,
    createdHoursAgo: 28,
  },
];
