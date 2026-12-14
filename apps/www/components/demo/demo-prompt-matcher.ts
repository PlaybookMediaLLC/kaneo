import type { ChannelId, MessageTurn, UseCaseId } from "./demo-sandbox-data";

export type PromptOutcome = "grounded" | "escalated" | "approval" | "feedback";

export type PromptMatchResult = {
  outcome: PromptOutcome;
  badge: string;
  guardrail: string;
  citedSource: string;
  linkedArtifact: string;
  deliveryStatus: string;
  turns: MessageTurn[];
};

type PromptRule = {
  pattern: RegExp;
  build: (prompt: string, brandName: string) => PromptMatchResult;
};

export const QUICK_PROMPTS = [
  "How do I fix an SSO callback loop?",
  "Can you refund an accidental seat?",
  "How do webhooks handle 400 vs 500 retries?",
  "Talk to a human support engineer",
] as const;

const PROMPT_RULES: PromptRule[] = [
  {
    pattern:
      /\b(human|person|agent|representative|manager|escalat\w*|someone real|live support)\b/i,
    build: (prompt) => ({
      outcome: "escalated",
      badge: "Escalated · Human request",
      guardrail: "Explicit Human-Request Short-Circuit (0 LLM tokens)",
      citedSource: "Escalation Policy · Direct Teammate Routing",
      linkedArtifact: "Private Handoff Note → Active Support Queue",
      deliveryStatus: "Short-circuited to teammate in 40ms",
      turns: [
        { role: "customer", author: "You", body: prompt },
        {
          role: "system",
          author: "Guardrail Policy",
          body: "Explicit human request detected before LLM invocation. Routed directly to an online teammate with full conversation context.",
        },
        {
          role: "team",
          author: "Alex (Support)",
          body: "I'm jumping in right away — I can see your workspace context and previous thread history. How can I help?",
          tag: "Escalated · 0 LLM calls",
        },
      ],
    }),
  },
  {
    pattern:
      /\b(refund|billing|invoice|cancel|charge|credit|pricing|discount|contract|seat)\b/i,
    build: (prompt) => ({
      outcome: "escalated",
      badge: "Escalated · Decline Policy",
      guardrail: "Decline Policy (billing_refund → always_handoff)",
      citedSource: "Workspace Policy · Restricted Billing Topics",
      linkedArtifact: "Structured Private Note → Billing Queue SLA",
      deliveryStatus: "Declined autonomous write · Routed to Billing",
      turns: [
        { role: "customer", author: "You", body: prompt },
        {
          role: "system",
          author: "Decline Policy",
          body: "Matched restricted topic `billing_refund` (`always_handoff`). AI answer suppressed; structured private note attached for Billing.",
        },
        {
          role: "team",
          author: "Maya (Billing)",
          body: "I've reviewed your billing inquiry and account ledger directly so we handle any refund or seat adjustment accurately without guesswork.",
          tag: "Always-handoff enforced",
        },
      ],
    }),
  },
  {
    pattern:
      /\b(sso|saml|oauth|idp|login|sign[\s-]?in|jwt|certificate|callback|auth)\b/i,
    build: (prompt, brandName) => ({
      outcome: "grounded",
      badge: "Grounded · Procedure matched",
      guardrail: "Procedure: SSO Troubleshooting + Quote Verification",
      citedSource: "Help Center · OAuth SSO & HS256 JWT Identity",
      linkedArtifact: "Matched Skill `sso_callback_triage`",
      deliveryStatus: "Grounded reply sent · 2 citations verified",
      turns: [
        { role: "customer", author: "You", body: prompt },
        {
          role: "ai",
          author: `${brandName} AI Agent`,
          body: "Verify that your IdP callback matches `/auth/sso/callback` with no trailing slash and that the active X.509 certificate is saved under Workspace Settings → SSO. For embedded widgets, sign user sessions with HS256 JWT using your workspace signing secret.",
          citation: "Help Center · OAuth SSO & JWT Identity",
          tag: "Grounded · Procedure matched",
        },
      ],
    }),
  },
  {
    pattern:
      /\b(webhook|api|mcp|sdk|widget|embed|retry|backoff|400|429|500|cli|token|openapi)\b/i,
    build: (prompt, brandName) => ({
      outcome: "approval",
      badge: "Grounded · Remote MCP lookup",
      guardrail: "Remote MCP Policy (lookup: auto, write: ask)",
      citedSource: "API Docs · Webhooks, Widget SDK & Remote MCP",
      linkedArtifact: "Read-only MCP diagnostic + Docs citation",
      deliveryStatus: "Verified via API docs & lookup tool",
      turns: [
        { role: "customer", author: "You", body: prompt },
        {
          role: "ai",
          author: `${brandName} AI Agent`,
          body: "Webhook deliveries retry with exponential backoff (up to 6 attempts) on 5xx responses and timeouts, while 4xx responses are treated as non-retryable client errors. Every API and Remote MCP write tool defaults to `ask` so teammates approve mutations before execution.",
          citation: "API Docs · Webhooks & Remote MCP Policy",
          tag: "Grounded · Remote MCP lookup",
        },
      ],
    }),
  },
  {
    pattern:
      /\b(voice|phone|call|twilio|sip|webrtc|whatsapp|instagram|messenger|discord|sms|email|dkim|spf)\b/i,
    build: (prompt, brandName) => ({
      outcome: "grounded",
      badge: "Grounded · Quote verified",
      guardrail: "Audience-Scoped Retrieval + Citation Verification",
      citedSource: "Help Center · Omnichannel, Voice AI & DKIM Email",
      linkedArtifact: "Channel Rollout Mode: off | draft | auto",
      deliveryStatus: "Grounded reply sent · Eval gate active",
      turns: [
        { role: "customer", author: "You", body: prompt },
        {
          role: "ai",
          author: `${brandName} AI Agent`,
          body: "Voice AI runs over Twilio, SIP, and WebRTC with HMAC-SHA1 signature verification, XML-escaped TwiML turns, inbox transcripts, and 1-click handoff. WhatsApp, Instagram DM, Facebook Messenger, Discord, Twilio SMS, and DKIM email share the same inbox and mandatory pre-auto eval gate.",
          citation: "Help Center · Omnichannel & Voice AI",
          tag: "Grounded · Quote verified",
        },
      ],
    }),
  },
  {
    pattern:
      /\b(feature|roadmap|export|csv|request|vote|changelog|wish|add support|suggestion|feedback)\b/i,
    build: (prompt, brandName) => ({
      outcome: "feedback",
      badge: "Grounded · Autopilot linked",
      guardrail: "Autopilot Signal Detection + Duplicate Clustering",
      citedSource: "Public Roadmap · Customer Feature Requests",
      linkedArtifact: "Feedback Board Post → Engineering Task → Changelog",
      deliveryStatus: "Product signal queued for teammate review",
      turns: [
        { role: "customer", author: "You", body: prompt },
        {
          role: "ai",
          author: `${brandName} AI Agent`,
          body: "I found a matching item on the public roadmap and flagged your request for our product team. Once the engineering task ships and the changelog publishes, you'll be notified automatically.",
          citation: "Public Roadmap · Feature Requests",
          tag: "Grounded · Autopilot linked",
        },
        {
          role: "system",
          author: "Autopilot Loop",
          body: "Detected product signal → queued duplicate match for 1-click vote attachment and linked engineering tracking.",
        },
      ],
    }),
  },
];

export function matchDemoPrompt(
  rawPrompt: string,
  context: { channel: ChannelId; useCase: UseCaseId; brandName: string },
): PromptMatchResult {
  const prompt = rawPrompt.trim();
  for (const rule of PROMPT_RULES) {
    if (rule.pattern.test(prompt)) {
      return rule.build(prompt, context.brandName);
    }
  }

  return {
    outcome: "escalated",
    badge: "Escalated · Hard Retrieval Gate",
    guardrail: "Hard Retrieval Gate (< 0.35 floor → Zero Hallucination)",
    citedSource: "No public article cleared 0.35 relevance floor",
    linkedArtifact: "Private Handoff Note + Teach Loop Knowledge Gap",
    deliveryStatus: `Handed off cleanly from ${context.channel} (${context.useCase})`,
    turns: [
      { role: "customer", author: "You", body: prompt },
      {
        role: "system",
        author: "Retrieval Gate",
        body: "Zero public sources met the 0.35 grounding threshold. Suppressed speculative reply, attached a structured handoff note, and logged a Teach Loop knowledge gap.",
      },
      {
        role: "team",
        author: "Jordan (Support)",
        body: `Instead of guessing, ${context.brandName} routed your question straight to me with full context. I'll answer this directly and approve a new Help Center snippet so the agent knows it next time.`,
        tag: "Escalated · Zero hallucination",
      },
    ],
  };
}
