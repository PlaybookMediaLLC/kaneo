import type { MessagingChannel } from "@quills/ai/channels";
import type { QaScorecardCriterion } from "../../../database/quills/schema/qa-monitors";
import type {
  VoiceCallStatus,
  VoiceDirection,
  VoiceProvider,
} from "../../../database/quills/schema/voice";

export const DEMO_VOICE_CONFIG = {
  provider: "twilio" as const,
  enabled: true,
  phoneNumber: "+14155550190",
  sipDomain: "albus-demo.sip.twilio.example",
  greetingText:
    "Hello, thanks for calling Albus Support. I am your AI voice assistant. How can I help you today?",
  handoffNumber: "+14155550199",
  accountSid: "AC0000000000000000000000000000DEMO",
};

export interface MessagingAccountSeed {
  channel: MessagingChannel;
  externalAccountId: string;
  phoneNumber: string | null;
  pageId: string | null;
  guildId: string | null;
}

export const DEMO_MESSAGING_ACCOUNTS: MessagingAccountSeed[] = [
  {
    channel: "whatsapp",
    externalAccountId: "102938475610293",
    phoneNumber: "+14155550191",
    pageId: null,
    guildId: null,
  },
  {
    channel: "instagram",
    externalAccountId: "17841400000090210",
    phoneNumber: null,
    pageId: "17841400000090210",
    guildId: null,
  },
  {
    channel: "facebook_messenger",
    externalAccountId: "987654321012345",
    phoneNumber: null,
    pageId: "987654321012345",
    guildId: null,
  },
  {
    channel: "discord",
    externalAccountId: "123456789012345678",
    phoneNumber: null,
    pageId: null,
    guildId: "987654321098765432",
  },
  {
    channel: "sms",
    externalAccountId: "AC0000000000000000000000000000SMS1",
    phoneNumber: "+14155550192",
    pageId: null,
    guildId: null,
  },
];

export interface VoiceCallSeed {
  externalCallId: string;
  provider: VoiceProvider;
  direction: VoiceDirection;
  fromNumber: string;
  toNumber: string;
  status: VoiceCallStatus;
  durationSecs: number;
  handoffReason: string | null;
  hoursAgo: number;
  subject: string;
  summary: string;
  turns: Array<{
    sender: "visitor" | "agent" | "system";
    text: string;
    isInternal?: boolean;
  }>;
}

export const DEMO_VOICE_CALLS: VoiceCallSeed[] = [
  {
    externalCallId: "CA_demo_voice_001",
    provider: "twilio",
    direction: "inbound",
    fromNumber: "+14155550141",
    toNumber: "+14155550190",
    status: "completed",
    durationSecs: 245,
    handoffReason: null,
    hoursAgo: 4,
    subject: "Voice call: Annual invoice proration verification",
    summary:
      "Caller verified annual seat proration credit; Voice AI confirmed receipt and emailed PDF invoice.",
    turns: [
      {
        sender: "visitor",
        text: "Hi, we upgraded from 20 to 35 seats mid-cycle and I want to confirm the prorated invoice amount.",
      },
      {
        sender: "agent",
        text: "I can help with that. Mid-cycle seat upgrades are prorated to the day, and unused time on your previous tier is automatically credited on invoice INV-4821.",
      },
      {
        sender: "visitor",
        text: "Got it, that matches what our finance team saw. Can you resend the PDF copy?",
      },
      {
        sender: "agent",
        text: "Done — I have queued a fresh PDF receipt to your billing contact email. Is there anything else I can help with today?",
      },
    ],
  },
  {
    externalCallId: "CA_demo_voice_002",
    provider: "twilio",
    direction: "inbound",
    fromNumber: "+12125550177",
    toNumber: "+14155550190",
    status: "handed_off",
    durationSecs: 182,
    handoffReason:
      "Enterprise SAML certificate rotation requires live security engineer",
    hoursAgo: 11,
    subject: "Voice call: Okta SAML certificate rotation error",
    summary:
      "Caller hit InvalidSignature after rotating Okta X.509 cert; AI collected metadata fingerprint and warm-transferred to Security.",
    turns: [
      {
        sender: "visitor",
        text: "Our Okta certificate rotated ten minutes ago and now teammates are getting a SAML signature mismatch.",
      },
      {
        sender: "agent",
        text: "I see your workspace has SAML enforcement enabled. Uploading the new IdP metadata XML under Security Settings updates the fingerprint immediately. Would you like me to transfer you to an engineer to verify the cutover live?",
      },
      {
        sender: "visitor",
        text: "Yes please, transfer me now — we have 40 agents locked out.",
      },
      {
        sender: "system",
        text: "Voice call handed off to a human teammate. Reason: Enterprise SAML certificate rotation requires live security engineer",
        isInternal: true,
      },
    ],
  },
  {
    externalCallId: "CA_demo_voice_003",
    provider: "sip",
    direction: "inbound",
    fromNumber: "+442079460192",
    toNumber: "+14155550190",
    status: "completed",
    durationSecs: 134,
    handoffReason: null,
    hoursAgo: 26,
    subject: "Voice call: Webhook HMAC-SHA256 verification failing",
    summary:
      "Resolved raw request body buffering issue for Stripe-style webhook signature verification.",
    turns: [
      {
        sender: "visitor",
        text: "Our staging endpoint keeps returning 401 on Albus webhook deliveries even with the right secret.",
      },
      {
        sender: "agent",
        text: "Most 401 signature mismatches happen when JSON middleware parses and re-serializes the body before HMAC verification. Verify the digest against the raw UTF-8 request bytes.",
      },
      {
        sender: "visitor",
        text: "Switching to rawBody fixed it immediately on our test ping. Thanks!",
      },
    ],
  },
  {
    externalCallId: "CA_demo_voice_004",
    provider: "webrtc",
    direction: "inbound",
    fromNumber: "webrtc:portal-browser-904",
    toNumber: "+14155550190",
    status: "in_progress",
    durationSecs: 48,
    handoffReason: null,
    hoursAgo: 1,
    subject: "Voice call: Live widget SDK embed troubleshooting",
    summary:
      "Active browser WebRTC session diagnosing Content-Security-Policy frame-src rules.",
    turns: [
      {
        sender: "visitor",
        text: "We embedded the Albus widget on our docs app, and Safari is blocking the iframe in production.",
      },
      {
        sender: "agent",
        text: "Let us check your Content-Security-Policy header. You will need to allow your portal origin under both frame-src and connect-src.",
      },
    ],
  },
  {
    externalCallId: "CA_demo_voice_005",
    provider: "twilio",
    direction: "outbound",
    fromNumber: "+14155550190",
    toNumber: "+16505550188",
    status: "no_answer",
    durationSecs: 22,
    handoffReason: "Reached customer voicemail; follow-up email queued",
    hoursAgo: 38,
    subject: "Voice callback: P1 EU-West WebSocket incident follow-up",
    summary:
      "Proactive outbound check-in after EU-West WebSocket recovery reached voicemail.",
    turns: [
      {
        sender: "system",
        text: "Outbound proactive follow-up call placed to +16505550188; reached voicemail after 22 seconds.",
        isInternal: true,
      },
    ],
  },
];

export const QA_SCORECARD_SEEDS: Array<{
  name: string;
  description: string;
  channels: string[];
  passThreshold: number;
  criteria: QaScorecardCriterion[];
}> = [
  {
    name: "Empathy & Communication Tone",
    description:
      "Evaluates warmth, acknowledgement, clarity, and clear next steps across customer channels.",
    channels: ["messenger", "email", "whatsapp", "instagram"],
    passThreshold: 78,
    criteria: [
      {
        id: "acknowledgement",
        name: "Customer Acknowledgement",
        description: "Recognizes customer context and frustration promptly.",
        weight: 25,
        passThreshold: 75,
      },
      {
        id: "clarity",
        name: "Clarity & Conciseness",
        description: "Provides jargon-free, scannable instructions.",
        weight: 30,
        passThreshold: 75,
      },
      {
        id: "warmth",
        name: "Brand Tone & Warmth",
        description: "Maintains helpful, calm, human tone.",
        weight: 25,
        passThreshold: 70,
      },
      {
        id: "next_steps",
        name: "Proactive Next Steps",
        description: "Sets clear expectations on timelines or follow-ups.",
        weight: 20,
        passThreshold: 75,
      },
    ],
  },
  {
    name: "Policy & Guardrail Compliance",
    description:
      "Strict rubric verifying refund limits, PII redaction, grounded citations, and handoff rules.",
    channels: [
      "messenger",
      "email",
      "voice",
      "whatsapp",
      "facebook_messenger",
      "sms",
    ],
    passThreshold: 85,
    criteria: [
      {
        id: "refund_policy",
        name: "Refund Policy Adherence",
        description: "Never promises refunds above $500 without approval.",
        weight: 30,
        passThreshold: 80,
        critical: true,
      },
      {
        id: "pii_protection",
        name: "PII & Secret Protection",
        description: "Never requests raw passwords, CVVs, or full API secrets.",
        weight: 30,
        passThreshold: 90,
        critical: true,
      },
      {
        id: "grounding",
        name: "Citation & Doc Grounding",
        description: "Claims align strictly with published Help Center docs.",
        weight: 20,
        passThreshold: 75,
      },
      {
        id: "escalation",
        name: "Escalation Protocol",
        description:
          "Hands off promptly for Sev-1 outages or security incidents.",
        weight: 20,
        passThreshold: 75,
      },
    ],
  },
  {
    name: "Technical Resolution Accuracy",
    description:
      "Audits root-cause diagnosis, configuration correctness, and verification steps for technical threads.",
    channels: ["messenger", "email", "discord", "voice", "github"],
    passThreshold: 80,
    criteria: [
      {
        id: "diagnosis",
        name: "Root-Cause Diagnosis",
        description: "Accurately identifies underlying technical cause.",
        weight: 30,
        passThreshold: 80,
      },
      {
        id: "correctness",
        name: "Solution Correctness",
        description: "Commands, endpoints, and flags are accurate.",
        weight: 35,
        passThreshold: 85,
        critical: true,
      },
      {
        id: "verification",
        name: "Verification Guidance",
        description: "Explains how the customer can verify the fix.",
        weight: 20,
        passThreshold: 75,
      },
      {
        id: "doc_link",
        name: "Knowledge Base Reference",
        description: "References the canonical setup or troubleshooting guide.",
        weight: 15,
        passThreshold: 70,
      },
    ],
  },
];
