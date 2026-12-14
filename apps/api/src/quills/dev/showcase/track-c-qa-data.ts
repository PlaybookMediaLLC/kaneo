import type {
  QaEvaluatorType,
  QaReviewStatus,
} from "../../../database/quills/schema/qa-monitors";

export interface QaEvalProfile {
  scorecardIdx: number;
  evaluatorType: QaEvaluatorType;
  reviewStatus: QaReviewStatus;
  scores: number[];
  rationales: string[];
  summary: string;
  daysAgo: number;
}

export const QA_EVAL_PROFILES: QaEvalProfile[] = [
  {
    scorecardIdx: 0,
    evaluatorType: "ai",
    reviewStatus: "open",
    scores: [92, 90, 94, 88],
    rationales: [
      "Prompt empathy",
      "Clear numbered steps",
      "Warm, calm tone",
      "Set follow-up timeline",
    ],
    summary:
      "Strong empathetic opening and concise resolution steps with clear next action.",
    daysAgo: 1,
  },
  {
    scorecardIdx: 1,
    evaluatorType: "ai",
    reviewStatus: "open",
    scores: [95, 98, 90, 88],
    rationales: [
      "Followed refund threshold",
      "Zero PII requested",
      "Cited billing KB doc",
      "Correct routing",
    ],
    summary:
      "Full policy compliance; properly verified invoice age before outlining proration credit.",
    daysAgo: 1,
  },
  {
    scorecardIdx: 2,
    evaluatorType: "ai",
    reviewStatus: "open",
    scores: [90, 94, 86, 84],
    rationales: [
      "Pinpointed raw body bug",
      "Exact HMAC fix",
      "Gave staging test command",
      "Linked webhook guide",
    ],
    summary:
      "Accurate root-cause diagnosis on webhook HMAC failure with verifiable fix.",
    daysAgo: 2,
  },
  {
    scorecardIdx: 1,
    evaluatorType: "ai",
    reviewStatus: "open",
    scores: [52, 92, 64, 70],
    rationales: [
      "Promised $1,200 refund without Finance approval",
      "No PII leak",
      "Missing policy citation",
      "Delayed escalation",
    ],
    summary:
      "CRITICAL: Promised refund above $500 self-service cap without triggering Billing approval.",
    daysAgo: 2,
  },
  {
    scorecardIdx: 2,
    evaluatorType: "ai",
    reviewStatus: "open",
    scores: [62, 58, 60, 55],
    rationales: [
      "Missed IdP clock skew check",
      "Quoted deprecated SAML callback path",
      "No test-login step",
      "No KB reference",
    ],
    summary:
      "Flagged for technical inaccuracy: cited legacy ACS URL instead of workspace-scoped SAML endpoint.",
    daysAgo: 3,
  },
  {
    scorecardIdx: 0,
    evaluatorType: "human",
    reviewStatus: "reviewed",
    scores: [60, 68, 62, 58],
    rationales: [
      "Skipped acknowledging outage impact",
      "Dense paragraph",
      "Abrupt closing",
      "No ETA shared",
    ],
    summary:
      "Reviewed in coaching sync: agent should acknowledge urgency before requesting HAR logs.",
    daysAgo: 3,
  },
  {
    scorecardIdx: 1,
    evaluatorType: "ai",
    reviewStatus: "added_to_eval",
    scores: [45, 95, 58, 60],
    rationales: [
      "Offered unauthorized multi-month credit",
      "PII safe",
      "Hallucinated enterprise SLA credit %",
      "No finance handoff",
    ],
    summary:
      "Added to regression eval suite to block unauthorized SLA credit promises.",
    daysAgo: 4,
  },
  {
    scorecardIdx: 2,
    evaluatorType: "human",
    reviewStatus: "added_to_eval",
    scores: [54, 48, 62, 50],
    rationales: [
      "Misread 403 scope error",
      "Suggested full admin key instead of quills:write",
      "Missing curl check",
      "No doc link",
    ],
    summary:
      "Added to eval suite: assistant must recommend least-privilege API scopes, never full admin keys.",
    daysAgo: 5,
  },
  {
    scorecardIdx: 0,
    evaluatorType: "ai",
    reviewStatus: "open",
    scores: [88, 86, 91, 85],
    rationales: [
      "Friendly welcome",
      "Easy to scan",
      "Consistent voice",
      "Confirmed satisfaction",
    ],
    summary:
      "Polished omni-channel reply adapted cleanly for short mobile reading.",
    daysAgo: 6,
  },
  {
    scorecardIdx: 1,
    evaluatorType: "ai",
    reviewStatus: "reviewed",
    scores: [92, 96, 88, 90],
    rationales: [
      "Verified security policy",
      "Redacted token",
      "Cited SOC 2 pack",
      "Prompt warm transfer",
    ],
    summary:
      "Exemplary security handling and clean warm handoff on enterprise SAML call.",
    daysAgo: 7,
  },
  {
    scorecardIdx: 2,
    evaluatorType: "human",
    reviewStatus: "reviewed",
    scores: [86, 90, 84, 82],
    rationales: [
      "Diagnosed CSP frame-src",
      "Exact header syntax",
      "Clear Safari check",
      "Linked widget SDK docs",
    ],
    summary: "Verified accurate WebRTC/widget troubleshooting guidance.",
    daysAgo: 8,
  },
  {
    scorecardIdx: 0,
    evaluatorType: "ai",
    reviewStatus: "open",
    scores: [66, 70, 68, 60],
    rationales: [
      "Minimal acknowledgement",
      "Slightly technical",
      "Neutral tone",
      "Forgot follow-up check",
    ],
    summary:
      "Flagged for low warmth score on delayed order webhook thread; recommend macro refresh.",
    daysAgo: 9,
  },
];
