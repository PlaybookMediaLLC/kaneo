import { brand, brandText } from "@kaneo/branding";
import type { PageFaqItem } from "@/components/editorial";

const name = brand.name;
const appUrl = brand.clientUrl.replace(/\/$/, "");
const widgetPkg = brandText("@quills/widget");

export type ChannelOverview = {
  id: string;
  eyebrow: string;
  title: string;
  href: string;
  description: string;
  highlights: string[];
  ctaLabel: string;
};

export const supportedChannels: ChannelOverview[] = [
  {
    id: "live-chat",
    eyebrow: "WEB MESSENGER",
    title: "Web Chat & Embeddable Widget",
    href: "/channels/live-chat",
    description:
      "Embed Home, Messages, Help + AI Ask, Feedback, Roadmap, Changelog, Surveys, and Screenshot Annotation directly inside your web or desktop app.",
    highlights: [
      "10+ framework adapters (React, Next.js, Vue, Svelte, Solid, HTML, Tauri, Electron)",
      "13 locales including full RTL Arabic layout",
      "HS256 JWT verified identity + SHA-256 proof-of-work anti-spam",
    ],
    ctaLabel: "Explore Live Chat & Widget",
  },
  {
    id: "email",
    eyebrow: "TWO-WAY EMAIL",
    title: "Email & Connected Mailboxes",
    href: "/channels/email",
    description:
      "Connect Gmail, Microsoft 365, or IMAP/SMTP mailboxes with two-way sync, or forward support aliases through an inbound MIME parser with custom DKIM sending domains.",
    highlights: [
      "Quoted-reply stripping, inline images, and SPF/DKIM verification",
      "Shared team queues and personal teammate mailboxes with sync health alerts",
      "Grounded AI draft and auto replies governed by your eval gate",
    ],
    ctaLabel: "Explore Email Support",
  },
  {
    id: "portal",
    eyebrow: "SELF-SERVICE",
    title: "Customer Portal",
    href: "/product/help-center",
    description:
      "Give customers a branded self-service hub on your custom domain combining searchable Help Center articles, Feedback boards, Public Roadmap, Changelog, and Status updates.",
    highlights: [
      "Custom domain + multi-brand isolation for agencies and multi-product teams",
      "Public vs. team visibility controls shared directly with the AI retrieval engine",
      "Customers track tickets, vote on requests, and subscribe to release updates",
    ],
    ctaLabel: "Explore Customer Portal",
  },
  {
    id: "voice",
    eyebrow: "VOICE AI & TELEPHONY",
    title: "Voice AI (Twilio, SIP & WebRTC)",
    href: "/channels/voice",
    description:
      "Answer phone and in-browser calls over Twilio, SIP, and WebRTC with audience-scoped public retrieval, decline-topic policies, explicit human-request escalation, and source citations — with transcripts in your shared inbox and 1-click human handoff.",
    highlights: [
      "HMAC-SHA1 X-Twilio-Signature webhook verification & XML-escaped TwiML turns",
      "Short-lived WebRTC session tokens plus full call transcripts in the inbox",
      "1-click human handoff with structured internal summary notes",
    ],
    ctaLabel: "Explore Voice AI Channel",
  },
  {
    id: "social",
    eyebrow: "SOCIAL & SMS MESSAGING",
    title: "WhatsApp, Instagram, Messenger, Discord & SMS",
    href: "/channels/social",
    description:
      "Bring WhatsApp Business, Instagram DM, Facebook Messenger, Discord interactions, and Twilio SMS into your unified omnichannel inbox with sealed credentials and per-channel AI guardrails.",
    highlights: [
      "Unified threading across WhatsApp, Instagram DM, Messenger, Discord & SMS",
      "Ed25519 Discord verification, sealed secrets & SSRF-allowlisted outbound delivery",
      "Per-channel off | draft | auto AI modes backed by the mandatory eval gate",
    ],
    ctaLabel: "Explore Social & SMS Channels",
  },
  {
    id: "slack",
    eyebrow: "INTERNAL Q&A & ALERTS",
    title: "Slack Q&A Agent",
    href: "/channels/slack",
    description:
      "Answer teammate questions via @mentions and DMs using verified workspace knowledge, while streaming support escalations and feedback alerts into Slack channels.",
    highlights: [
      "Draws on Help Center, Docs, PDFs, Web Sources, and team-only Snippets",
      "Hard retrieval gate and inline source citations on every Slack answer",
      "OAuth installation paired with HMAC signing secret verification",
    ],
    ctaLabel: "Explore Slack Agent",
  },
  {
    id: "github",
    eyebrow: "ENGINEERING INBOX",
    title: "GitHub Issues Inbox",
    href: "/channels/github",
    description:
      "Pull GitHub issues straight into your shared support queue, reply back as native GitHub comments, and link issues directly to Feedback Boards and Project Tasks.",
    highlights: [
      "Bidirectional comment sync without forcing support teammates into GitHub tabs",
      "Private teammate notes, SLAs, assignments, and Copilot drafts inside the inbox",
      "Link to Feedback votes and Project tasks so reporters hear when fixes ship",
    ],
    ctaLabel: "Explore GitHub Inbox",
  },
  {
    id: "mobile-sdks",
    eyebrow: "NATIVE MOBILE",
    title: "Native Mobile SDKs",
    href: "/channels/live-chat#mobile-sdks",
    description:
      "Deliver native in-app support chat, Help Center, AI Ask, Feedback, and verified identity across iOS, Android, Flutter, and React Native apps.",
    highlights: [
      "Four dedicated SDKs: Swift (iOS/macOS), Android (Kotlin), Flutter, and React Native",
      "Shared HS256 JWT identity merges mobile and web customer histories automatically",
      "Consistent conversation threading and push-ready event hooks",
    ],
    ctaLabel: "View Mobile SDK Snippets",
  },
];

export const unsupportedChannelsNotice = {
  eyebrow: "TRANSPARENT CHANNEL SCOPE",
  title: "Shipped omnichannel coverage & current boundaries",
  summary: `${name} now ships Web Chat, 4 Native Mobile SDKs, two-way Email, Customer Portal, Voice AI (Twilio, SIP, WebRTC), WhatsApp Business, Instagram DM, Facebook Messenger, Discord, Twilio SMS, Slack Q&A, and GitHub Issues in one workspace. A few niche messaging networks remain outside our native channel list today:`,
  unavailable: [
    "X / Twitter DMs",
    "Telegram Bot API",
    "LINE Messaging",
    "WeChat Official Accounts",
  ],
};

export type WidgetFrameworkSnippet = {
  id: string;
  label: string;
  kind: "web" | "mobile";
  install: string;
  filename: string;
  code: string;
};

export const widgetFrameworks: WidgetFrameworkSnippet[] = [
  {
    id: "react",
    label: "React",
    kind: "web",
    install: `npm install ${widgetPkg}`,
    filename: "App.tsx",
    code: `import { QuillsWidget } from "${widgetPkg}/react";

export function App({ ssoToken }: { ssoToken?: string }) {
  return (
    <QuillsWidget
      instanceUrl="${appUrl}"
      workspace="acme"
      identity={ssoToken ? { ssoToken } : undefined}
      locale="en"
    />
  );
}`,
  },
  {
    id: "nextjs",
    label: "Next.js",
    kind: "web",
    install: `npm install ${widgetPkg}`,
    filename: "app/api/support/token/route.ts + components/support-agent.tsx",
    code: `// app/api/support/token/route.ts
import { createQuillsTokenRoute } from "${widgetPkg}/next/server";

export const GET = createQuillsTokenRoute({
  secret: process.env.QUILLS_WIDGET_SECRET,
  getUser: async (request) => {
    const session = await getSession(request);
    if (!session?.user?.email) return null;
    return { sub: session.user.id, email: session.user.email, name: session.user.name };
  },
});

// components/support-agent.tsx ("use client")
import { usePathname } from "next/navigation";
import { QuillsNextSupport } from "${widgetPkg}/next";

export function SupportAgent({ userId }: { userId?: string | null }) {
  const pathname = usePathname();
  return (
    <QuillsNextSupport
      instanceUrl={process.env.NEXT_PUBLIC_QUILLS_URL!}
      workspace={process.env.NEXT_PUBLIC_QUILLS_WORKSPACE!}
      pathname={pathname}
      userKey={userId}
    />
  );
}`,
  },
  {
    id: "vue",
    label: "Vue",
    kind: "web",
    install: `npm install ${widgetPkg}`,
    filename: "main.ts",
    code: `import { createApp } from "vue";
import { QuillsVuePlugin } from "${widgetPkg}/vue";
import App from "./App.vue";

const app = createApp(App);
app.use(QuillsVuePlugin, {
  instanceUrl: "${appUrl}",
  workspace: "acme",
  mode: "support",
  locale: "en",
});
app.mount("#app");`,
  },
  {
    id: "svelte",
    label: "Svelte",
    kind: "web",
    install: `npm install ${widgetPkg}`,
    filename: "SupportMessenger.svelte",
    code: `<script lang="ts">
  import { quillsSupport } from "${widgetPkg}/svelte";

  export let ssoToken: string | undefined;
</script>

<div
  use:quillsSupport={{
    instanceUrl: "${appUrl}",
    workspace: "acme",
    identity: ssoToken ? { ssoToken } : undefined,
    locale: "en",
  }}
/>`,
  },
  {
    id: "solid",
    label: "Solid",
    kind: "web",
    install: `npm install ${widgetPkg}`,
    filename: "SupportMessenger.tsx",
    code: `import { onCleanup, onMount } from "solid-js";
import { mountQuillsSupport } from "${widgetPkg}/solid";

export function SupportMessenger(props: { ssoToken?: string }) {
  onMount(() => {
    const dispose = mountQuillsSupport({
      instanceUrl: "${appUrl}",
      workspace: "acme",
      identity: props.ssoToken ? { ssoToken: props.ssoToken } : undefined,
      locale: "en",
    });
    onCleanup(dispose);
  });

  return null;
}`,
  },
  {
    id: "html",
    label: "HTML",
    kind: "web",
    install: "Drop-in script tag or <quills-support> Web Component",
    filename: "index.html",
    code: `<script
  defer
  src="${appUrl}/api/quills-public/acme/widget/sdk.js"
  data-instance-url="${appUrl}"
  data-workspace="acme"
></script>`,
  },
  {
    id: "swift",
    label: "Swift",
    kind: "mobile",
    install: "Swift Package Manager · quills-swift (QuillsKit, QuillsWidget)",
    filename: "SupportSheet.swift",
    code: `import SwiftUI
import QuillsKit
import QuillsWidget

struct SupportSheet: View {
  @State private var showSupport = false
  private let config = try! QuillsConfiguration(
    instanceURL: URL(string: "${appUrl}")!,
    workspace: "acme",
    mode: .support
  )

  var body: some View {
    Button("Help") { showSupport = true }
      .quillsSupportSheet(
        isPresented: $showSupport,
        configuration: config,
        identityToken: { try await backend.quillsIdentityToken() }
      )
  }
}`,
  },
  {
    id: "kotlin",
    label: "Kotlin",
    kind: "mobile",
    install: "Gradle · quills-kit & quills-widget",
    filename: "SupportScreen.kt",
    code: `// Uses QuillsConfiguration & QuillsClient (quills-kit) and QuillsSupportView (quills-widget)
val config = QuillsConfiguration(
  instanceUrl = "${appUrl}",
  workspace = "acme",
  locale = "en",
)

@Composable
fun SupportScreen(fetchIdentityToken: suspend () -> String?) {
  QuillsSupportView(
    configuration = config,
    identityToken = fetchIdentityToken,
  )
}`,
  },
  {
    id: "flutter",
    label: "Flutter",
    kind: "mobile",
    install: "flutter pub add quills_support",
    filename: "support_button.dart",
    code: `import 'package:flutter/material.dart';
import 'package:quills_support/quills_support.dart';

final config = QuillsConfiguration(
  instanceUrl: Uri.parse('${appUrl}'),
  workspace: 'acme',
  locale: 'en',
);

// Open modal sheet (or embed QuillsSupportView / headless QuillsClient)
await showQuillsSupportSheet(
  context,
  configuration: config,
  identityToken: fetchIdentityToken,
);`,
  },
  {
    id: "react-native",
    label: "React Native",
    kind: "mobile",
    install: "npm install @quills/react-native",
    filename: "SupportScreen.tsx",
    code: `import { useRef } from "react";
import { WebView } from "react-native-webview";
import {
  buildReactNativeWidgetHtml,
  parseBridgeMessage,
  rnBridgeScripts,
} from "@quills/react-native";

const config = { instanceUrl: "${appUrl}", workspace: "acme", mode: "support" as const };

// Also exports QuillsNativeClient for headless native support UIs
export function SupportScreen({ fetchToken }: { fetchToken: () => Promise<string | null> }) {
  const webViewRef = useRef<WebView>(null);
  return (
    <WebView
      ref={webViewRef}
      incognito
      source={{ html: buildReactNativeWidgetHtml(config, { initialView: "chat" }), baseUrl: config.instanceUrl }}
      onMessage={async (event) => {
        if (parseBridgeMessage(event.nativeEvent.data)?.type === "ready") {
          webViewRef.current?.injectJavaScript(rnBridgeScripts.identify(await fetchToken()));
        }
      }}
    />
  );
}`,
  },
];

export const widgetSurfaces = [
  {
    name: "Home",
    detail:
      "Branded greeting, live status indicator, quick links, and recent conversation resume.",
  },
  {
    name: "Messages",
    detail:
      "Real-time chat with teammates and the grounded AI Customer Agent, typing indicators, and attachments.",
  },
  {
    name: "Help + AI Ask",
    detail:
      "Instant searchable Help Center paired with cited AI Ask answers directly inside the launcher.",
  },
  {
    name: "Feedback",
    detail:
      "Customers browse boards, submit requests, and cast votes without leaving your app.",
  },
  {
    name: "Roadmap",
    detail:
      "Live view of planned, in-progress, and shipped items linked to customer votes.",
  },
  {
    name: "Changelog",
    detail:
      "Release notes and verified release announcements surfaced right where users work.",
  },
  {
    name: "Surveys",
    detail:
      "Lightweight in-widget CSAT and targeted micro-surveys captured alongside customer identity.",
  },
  {
    name: "Screenshot Annotation",
    detail:
      "Customers capture the current screen, blur or highlight areas, and attach it straight to a bug report.",
  },
];

export const widgetSecurityAndLocales = [
  {
    eyebrow: "13 LOCALES + RTL",
    title: "Localized UI including right-to-left Arabic",
    body: "Ship native widget copy across 13 supported locales with automatic RTL layout mirroring for Arabic — no custom stylesheet overrides required.",
  },
  {
    eyebrow: "HS256 JWT IDENTITY",
    title: "Verified customer identity with zero spoofing",
    body: "Sign short-lived HS256 JWTs on your backend using the workspace widget secret. Returning users merge cleanly across web and mobile while unsigned impersonation attempts are rejected.",
  },
  {
    eyebrow: "SHA-256 POW ANTI-SPAM",
    title: "Proof-of-work protection for anonymous visitors",
    body: "Unauthenticated widget sessions solve a lightweight client-side SHA-256 proof-of-work challenge before opening threads — stopping scripted spam without frustrating real users with CAPTCHAs.",
  },
];

export const emailCapabilities = [
  {
    eyebrow: "TWO-WAY CONNECTED MAILBOXES",
    title: "Gmail, Microsoft 365 & IMAP/SMTP",
    body: "Connect Google Workspace (Gmail OAuth), Microsoft 365 (OAuth), or any standard IMAP/SMTP mailbox for two-way sync. Threads stay aligned between your mail provider and the shared inbox.",
  },
  {
    eyebrow: "INBOUND MIME PARSER",
    title: "Forwarding with quoted-reply stripping & inline media",
    body: "Forward support aliases straight into the inbox. Our MIME parser strips redundant quoted reply chains, preserves inline screenshots and attachments, and validates SPF/DKIM authentication headers.",
  },
  {
    eyebrow: "CUSTOM SENDING DOMAINS",
    title: "Custom DKIM sending domains",
    body: "Send outbound replies from support@yourdomain.com with verified DNS records and DKIM cryptographic signatures so customer replies land in the primary inbox.",
  },
  {
    eyebrow: "SHARED & PERSONAL MAILBOXES",
    title: "Team queues plus personal teammate addresses",
    body: "Route shared addresses (support@, billing@, security@) into collaborative queues with collision protection, assignments, and SLAs alongside personal teammate mailboxes.",
  },
  {
    eyebrow: "OPERATIONAL VISIBILITY",
    title: "Sync health alerts",
    body: "Continuous connection checks alert workspace admins immediately if an OAuth refresh token expires, an IMAP credential changes, or DKIM DNS records drift.",
  },
  {
    eyebrow: "GROUNDED AI ON EMAIL",
    title: "AI draft and auto email replies",
    body: "Apply the exact same seven-stage grounded AI pipeline to email threads. Start in isolated draft mode for teammate approval, or unlock auto replies after passing the guardrail eval gate.",
  },
];

export const slackCapabilities = [
  {
    eyebrow: "Q&A AGENT",
    title: "@mentions and direct messages answered with citations",
    body: "Mention the bot in any channel or send a DM to ask product, troubleshooting, or policy questions. Replies include source citations grounded in your Help Center, Docs, PDFs, Web Sources, and team-only Snippets.",
  },
  {
    eyebrow: "TEAM KNOWLEDGE SCOPE",
    title: "Public docs plus internal team Snippets",
    body: "Unlike public customer channels, the Slack Q&A Agent can draw on internal runbooks and team-only Snippets while still enforcing the hard retrieval gate so it never fabricates answers.",
  },
  {
    eyebrow: "NOTIFICATIONS & FEEDBACK ALERTS",
    title: "Real-time support and feedback routing",
    body: "Stream new conversations, AI-to-human handoffs, SLA warnings, and customer feedback posts straight into dedicated Slack channels so engineering and support stay in sync.",
  },
  {
    eyebrow: "SECURITY & AUTH",
    title: "Workspace OAuth + signing secret verification",
    body: "Install cleanly via Slack OAuth 2.0 per workspace. Every inbound event request is verified against Slack's HMAC signing secret before processing.",
  },
];

export const githubCapabilities = [
  {
    eyebrow: "BIDIRECTIONAL SYNC",
    title: "Issues arrive in your inbox; replies post as GitHub comments",
    body: "Connect repositories so newly opened GitHub issues and follow-up comments appear in the same shared support queue as chat and email. Teammate replies publish back directly to the GitHub issue thread.",
  },
  {
    eyebrow: "SHARED INBOX WORKFLOW",
    title: "Internal notes, SLAs, assignments & Copilot",
    body: "Collaborate privately with teammates inside the conversation thread, assign owners, track SLA timers, and draft grounded replies with Copilot without leaking internal discussion onto public GitHub issues.",
  },
  {
    eyebrow: "FEEDBACK & PROJECTS GRAPH",
    title: "Link issues straight to Feedback Boards & Project Tasks",
    body: "Connect a GitHub issue conversation directly to a customer feedback post (aggregating demand and votes) or an engineering project task so triage never fragments across disconnected tools.",
  },
  {
    eyebrow: "VERIFIED RELEASES",
    title: "Close the loop automatically when the fix ships",
    body: "Track the linked task through your project board and verify the release so every affected customer and voter is notified automatically alongside your changelog entry.",
  },
];

export const voiceCapabilities = [
  {
    eyebrow: "TWILIO, SIP & WEBRTC",
    title: "Phone, SIP trunking, and in-browser voice",
    body: "Configure Twilio voice webhooks, SIP forwarding, and short-lived WebRTC session tokens from one workspace voice configuration so callers reach the same support queue over PSTN or web.",
  },
  {
    eyebrow: "CRYPTOGRAPHIC VERIFICATION",
    title: "HMAC-SHA1 X-Twilio-Signature validation",
    body: "Every inbound Twilio webhook request is verified against your workspace's sealed auth token using HMAC-SHA1 X-Twilio-Signature checks before any turn executes.",
  },
  {
    eyebrow: "GROUNDED VOICE GUARDRAILS",
    title: "XML-escaped TwiML turns with retrieval & decline gates",
    body: "Voice turns run audience-scoped public retrieval through evaluateRetrievalGate, enforce quote_only and always_handoff decline-topic policies plus explicit human-request escalation, attach source citations, and render strictly XML-escaped TwiML responses.",
  },
  {
    eyebrow: "UNIFIED INBOX TRANSCRIPTS",
    title: "Every call persisted as a searchable inbox thread",
    body: "Live speech turns, caller metadata, and complete call transcripts persist directly inside your shared inbox so support, product, and engineering share one continuous customer history.",
  },
  {
    eyebrow: "WEBRTC SESSION TOKENS",
    title: "Browser and app voice without exposing secrets",
    body: "Mint scoped, short-lived WebRTC session tokens on the server via POST /channels/voice/webrtc-token so customers can start voice conversations directly from your app or portal.",
  },
  {
    eyebrow: "1-CLICK HUMAN HANDOFF",
    title: "Warm transfer with structured internal context",
    body: "Trigger 1-click human handoff (or let explicit human-request detection short-circuit automatically) with a private note summarizing caller intent, attempted steps, and consulted sources.",
  },
];

export const socialCapabilities = [
  {
    eyebrow: "FIVE MESSAGING NETWORKS",
    title: "WhatsApp, Instagram DM, Messenger, Discord & SMS",
    body: "Connect WhatsApp Business, Instagram Direct Messages, Facebook Messenger, Discord Interactions, and Twilio SMS under one /channels/messaging configuration without stitching together third-party bridges.",
  },
  {
    eyebrow: "UNIFIED OMNICHANNEL THREADING",
    title: "One inbox queue and Customer Directory profile",
    body: "Inbound messages across every social and SMS network thread cleanly alongside web chat, email, and voice inside your shared inbox — resolving onto one unified customer profile with SLAs, macros, and collision protection.",
  },
  {
    eyebrow: "VERIFIED WEBHOOK INGESTION",
    title: "Ed25519 Discord, Meta HMAC & Twilio signature checks",
    body: "Discord interactions are verified with Ed25519 cryptographic signatures, Meta webhooks verify app secret HMAC signatures, and Twilio SMS webhooks verify X-Twilio-Signature before creating messages.",
  },
  {
    eyebrow: "SEALED CREDENTIALS",
    title: "Encrypted at rest in integrations.secrets",
    body: "Provider access tokens, webhook signing keys, and Discord public keys are stored encrypted inside integrations.secrets and are never returned in plaintext by API responses.",
  },
  {
    eyebrow: "SSRF-ALLOWLISTED OUTBOUND",
    title: "Strict provider host allowlist for outbound replies",
    body: "Outbound social and SMS delivery enforces an explicit SSRF host allowlist limited strictly to verified provider endpoints (graph.facebook.com, api.twilio.com, and discord.com).",
  },
  {
    eyebrow: "PER-CHANNEL AI GUARDRAILS",
    title: "Independent off | draft | auto rollout per channel",
    body: "Run each messaging channel independently in off, isolated draft, or auto mode — sharing the mandatory pre-auto guardrail eval gate, decline topics, and citation enforcement.",
  },
];

export const channelsHubFaqs: PageFaqItem[] = [
  {
    question: "Which customer and team channels ship today?",
    answer: `${name} ships nine+ native channel surfaces today: the embeddable web messenger widget, 4 native mobile SDKs (Swift, Android/Kotlin, Flutter, React Native), two-way email (Gmail, Microsoft 365, IMAP/SMTP, inbound forwarding + custom DKIM), Customer Portal, Voice AI (Twilio, SIP, WebRTC), Social & SMS messaging (WhatsApp Business, Instagram DM, Facebook Messenger, Discord, Twilio SMS), Slack Q&A & Operator, and bidirectional GitHub Issues Inbox.`,
  },
  {
    question:
      "Are Voice AI, SMS, WhatsApp, Instagram, Messenger, and Discord supported?",
    answer:
      "Yes. Voice AI ships with Twilio, SIP, and WebRTC support (HMAC-SHA1 X-Twilio-Signature verification, XML-escaped TwiML turns, inbox transcripts, and 1-click human handoff), and Social & Messaging ships WhatsApp Business, Instagram DM, Facebook Messenger, Discord (Ed25519 verified), and Twilio SMS with sealed credentials and SSRF-allowlisted outbound delivery.",
  },
  {
    question: "Can I set different AI modes per channel?",
    answer:
      "Yes. Each channel can independently run in off, draft, or auto mode. Switching any channel to auto requires passing a deterministic guardrail eval run first.",
  },
  {
    question:
      "Do conversations from different channels merge onto one customer profile?",
    answer:
      "Yes. Verified widget JWTs, email addresses, voice callers, social/SMS handles, portal accounts, and linked contacts resolve into a unified Customer Directory profile with full conversation, feedback vote, and project context.",
  },
  {
    question: "Can I run multiple brands with separate portals and widgets?",
    answer:
      "Yes. Business and Enterprise workspaces support multiple brands with isolated portals, custom domains, help centers, feedback boards, and widget configurations.",
  },
];

export const voiceFaqs: PageFaqItem[] = [
  {
    question: "Which telephony and voice transports are supported?",
    answer: `${name} supports inbound Twilio Voice webhooks, SIP forwarding, and short-lived WebRTC session tokens for browser and in-app voice — configured under one workspace voice settings surface (/channels/voice/config).`,
  },
  {
    question: "How are inbound Twilio voice webhooks authenticated?",
    answer:
      "Every POST request to /api/quills-public/signed/channels/voice/{integrationId}/twilio is cryptographically verified using HMAC-SHA1 X-Twilio-Signature against the workspace's sealed auth token before any turn runs.",
  },
  {
    question: "How are Voice AI turns grounded and guarded?",
    answer:
      "Voice turns run audience-scoped public retrieval gated by evaluateRetrievalGate, enforce your workspace's quote_only and always_handoff decline-topic policies alongside explicit human-request escalation, attach source citations to spoken replies, and render strictly XML-escaped TwiML responses.",
  },
  {
    question: "Where do call transcripts go and how does human handoff work?",
    answer:
      "Every call session and turn transcript is persisted directly inside the unified shared inbox. Teammates or callers can trigger a 1-click handoff (POST /channels/voice/sessions/{sessionId}/handoff), attaching a structured internal summary note so the human agent sees full context immediately.",
  },
  {
    question:
      "How does WebRTC voice avoid exposing long-lived credentials to browsers?",
    answer:
      "Your backend or workspace session requests a scoped, short-lived session token from POST /channels/voice/webrtc-token. Provider secrets remain sealed server-side in integrations.secrets.",
  },
];

export const socialFaqs: PageFaqItem[] = [
  {
    question: "Which social and messaging networks are supported today?",
    answer:
      "Five networks ship in the unified Social & Messaging channel: WhatsApp Business, Instagram DM, Facebook Messenger, Discord (Interactions endpoint), and SMS via Twilio.",
  },
  {
    question: "How are inbound webhooks verified and credentials stored?",
    answer:
      "Discord interactions are verified using Ed25519 signatures, Meta webhooks (WhatsApp, Instagram, Messenger) are verified via HMAC signatures, and Twilio SMS uses HMAC-SHA1 X-Twilio-Signature checks. All secrets are stored encrypted in integrations.secrets and never echoed in API responses.",
  },
  {
    question: "How does outbound message delivery prevent SSRF?",
    answer:
      "Outbound provider dispatch is locked to a strict SSRF host allowlist covering only verified provider APIs: graph.facebook.com (WhatsApp, Instagram, Messenger), api.twilio.com (SMS), and discord.com (Discord).",
  },
  {
    question:
      "Can we keep WhatsApp or SMS in draft mode while web chat runs on auto?",
    answer:
      "Yes. Every messaging channel supports independent off, draft, and auto modes. Turning on auto mode for any channel still enforces the mandatory pre-auto guardrail eval gate and workspace decline topics.",
  },
  {
    question: "Are X/Twitter DMs or Telegram supported today?",
    answer:
      "Not currently. We focus on WhatsApp Business, Instagram DM, Facebook Messenger, Discord, and Twilio SMS alongside web chat, mobile SDKs, email, voice, Slack, and GitHub Issues.",
  },
];

export const liveChatFaqs: PageFaqItem[] = [
  {
    question: "What does the embeddable widget include beyond live chat?",
    answer:
      "One lightweight embed includes Home, Messages, Help + AI Ask, Feedback boards, Public Roadmap, Changelog, Surveys, and built-in Screenshot Annotation — toggle any surface on or off per brand.",
  },
  {
    question: "Which web and mobile frameworks have native adapters?",
    answer:
      "The web widget ships first-class adapters for React, Next.js, Vue, Svelte, Solid, plain HTML, Web Components, Tauri, and Electron. Native mobile apps can use our dedicated Swift (iOS/macOS), Android (Kotlin), Flutter, and React Native SDKs.",
  },
  {
    question: "How does verified identity work in the widget?",
    answer:
      "Your backend signs a short-lived HS256 JWT with your workspace widget secret containing the customer's ID and email. Passing that token prevents spoofing and keeps history merged across devices.",
  },
  {
    question: "How does the widget block spam without CAPTCHAs?",
    answer:
      "Anonymous widget sessions complete a fast client-side SHA-256 proof-of-work challenge before submitting messages, paired with IP blocking and rate controls on the API.",
  },
  {
    question: "Does the widget support right-to-left languages?",
    answer:
      "Yes. The widget ships with 13 locales including full right-to-left (RTL) Arabic support.",
  },
];

export const emailFaqs: PageFaqItem[] = [
  {
    question:
      "What is the difference between Connected Mailboxes and Inbound Forwarding?",
    answer:
      "Connected Mailboxes sync bidirectionally via Gmail OAuth, Microsoft 365 OAuth, or IMAP/SMTP so sent and received mail stays mirrored in your provider. Inbound Forwarding lets you forward any address into our MIME parser and send outbound replies through your custom DKIM sending domain.",
  },
  {
    question:
      "Does the inbound parser handle long reply chains and inline screenshots?",
    answer:
      "Yes. The inbound MIME parser strips quoted historical replies so threads stay readable, preserves inline images and file attachments, and checks SPF and DKIM headers on incoming mail.",
  },
  {
    question: "How do I send replies from support@mydomain.com?",
    answer:
      "Configure a custom sending domain in workspace settings, publish the provided DNS and DKIM records, and verify ownership. Outbound replies are DKIM-signed from your domain.",
  },
  {
    question: "What happens if a mailbox OAuth token expires?",
    answer:
      "Sync Health Alerts continuously monitor connected mailboxes and notify workspace administrators as soon as authentication, IMAP connectivity, or DNS verification fails so no email silently stalls.",
  },
  {
    question: "Can the AI agent draft or send email replies automatically?",
    answer:
      "Yes. Enable draft mode to generate isolated AI drafts inside email threads for teammate review, or enable auto mode once your workspace passes the mandatory guardrail eval run.",
  },
];

export const slackFaqs: PageFaqItem[] = [
  {
    question: "How does the Slack Q&A Agent know what to answer?",
    answer:
      "When a teammate @mentions the bot in a channel or sends a DM, it runs hybrid lexical and vector retrieval across your Help Center, Docs, PDFs, Web Sources, and team-only Snippets — then cites its sources or declines cleanly if no qualifying content exists.",
  },
  {
    question:
      "Does the Slack agent respect the same guardrails as the Customer Agent?",
    answer:
      "Yes. The hard retrieval gate, citation checks, decline policies, and PostgreSQL RLS workspace isolation apply to Slack queries as well.",
  },
  {
    question:
      "Can Slack receive notifications for new support tickets and feedback posts?",
    answer:
      "Yes. Route new conversations, escalations, and customer feedback alerts directly to chosen Slack channels alongside the Q&A Agent.",
  },
  {
    question: "How is the Slack integration authenticated?",
    answer:
      "Workspaces connect via standard Slack OAuth 2.0, and every incoming event payload is verified using Slack's HMAC signing secret before execution.",
  },
];

export const githubFaqs: PageFaqItem[] = [
  {
    question: "How does the bidirectional GitHub Issues Inbox work?",
    answer:
      "Once connected to your GitHub repositories, new issues and issue comments create or update conversations in your shared inbox. When a teammate replies from the inbox, it posts directly back to GitHub as an issue comment.",
  },
  {
    question: "Are internal inbox notes ever posted to GitHub?",
    answer:
      "Never. Private teammate notes, Copilot drafts, and internal triage stay strictly inside your workspace inbox — only explicit public replies publish back to the GitHub issue.",
  },
  {
    question: "How does it connect to Feedback Boards and Project Tasks?",
    answer:
      "Any GitHub issue conversation can be linked straight to a customer feedback post (rolling up votes and customer context) or an engineering project task. When the task ships in a verified release, linked stakeholders stay updated.",
  },
  {
    question:
      "Can we use macros, SLAs, and AI Copilot on GitHub issue threads?",
    answer:
      "Yes. Because GitHub issues live as first-class conversations in your shared inbox, teammates get the exact same assignments, macros, SLA policies, collision protection, and Copilot assistance they use on chat and email.",
  },
];
