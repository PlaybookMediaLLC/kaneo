import { brand } from "@kaneo/branding";
import { GitPullRequest, Globe, Mail, MessageSquare } from "lucide-react";

export type ChannelId = "widget" | "email" | "portal" | "github";
export type UseCaseId = "saas" | "feedback" | "agency" | "devtools";

export type ChannelMeta = {
  id: ChannelId;
  label: string;
  badge: string;
  headerTitle: string;
  headerSub: string;
  ingestionNote: string;
  icon: typeof MessageSquare;
};

export type MessageTurn = {
  role: "customer" | "ai" | "system" | "team";
  author: string;
  body: string;
  citation?: string;
  tag?: string;
};

export type UseCaseScenario = {
  id: UseCaseId;
  label: string;
  summary: string;
  guardrail: string;
  citedSource: string;
  linkedArtifact: string;
  channelOverride: Record<
    ChannelId,
    { subject: string; customerHandle: string; deliveryStatus: string }
  >;
  turns: MessageTurn[];
};

export const CHANNELS: ChannelMeta[] = [
  {
    id: "widget",
    label: "Widget",
    badge: "HS256 JWT Verified",
    headerTitle: "In-app Messenger Widget",
    headerSub: "React / Next.js / Script embed · 13 locales",
    ingestionNote:
      "Authenticated widget session with verified customer identity and proof-of-work spam guard.",
    icon: MessageSquare,
  },
  {
    id: "email",
    label: "Email",
    badge: "Custom DKIM Domain",
    headerTitle: "Threaded Email Inbox",
    headerSub: "Gmail / M365 / IMAP + inbound MIME parsing",
    ingestionNote:
      "Quoted replies stripped cleanly, inline attachments preserved, replies sent from your DKIM domain.",
    icon: Mail,
  },
  {
    id: "portal",
    label: "Portal",
    badge: "Custom Domain",
    headerTitle: "Customer Support Portal",
    headerSub: "Ticket history, help articles & feedback votes",
    ingestionNote:
      "Signed-in customer portal with live ticket status, article suggestions, and roadmap visibility.",
    icon: Globe,
  },
  {
    id: "github",
    label: "GitHub",
    badge: "Two-Way Sync",
    headerTitle: "GitHub Issues Inbox",
    headerSub: "Repository issues threaded alongside support",
    ingestionNote:
      "GitHub issue ingested into the shared queue; teammate replies post directly back as GitHub comments.",
    icon: GitPullRequest,
  },
];

export const USE_CASES: UseCaseScenario[] = [
  {
    id: "saas",
    label: "SaaS Support",
    summary:
      "Grounded AI resolves technical setup questions with citations, then hands billing changes off with an approval guard.",
    guardrail: "Retrieval Gate + Decline Policy (billing → always_handoff)",
    citedSource: "Help Center · OAuth SSO Callback Setup (public)",
    linkedArtifact: "Private handoff note + Billing queue SLA",
    channelOverride: {
      widget: {
        subject: "Live chat · SSO redirect loop & seat refund",
        customerHandle: "Maya Lin (Acme Corp · Growth)",
        deliveryStatus: "Replied in widget · 1.4s",
      },
      email: {
        subject: "Re: SSO login loops after updating callback URL",
        customerHandle: "maya@acme.example",
        deliveryStatus: "Sent via support@yourapp.com (DKIM pass)",
      },
      portal: {
        subject: "Ticket #1084 · SSO callback & accidental seat",
        customerHandle: "Maya Lin · Portal verified",
        deliveryStatus: "Ticket status updated → Waiting on Billing",
      },
      github: {
        subject: "Issue #318 · OAuth callback mismatch after v2.4",
        customerHandle: "@mayalin · acme/cloud-app",
        deliveryStatus: "Posted reply comment to GitHub #318",
      },
    },
    turns: [
      {
        role: "customer",
        author: "Maya Lin",
        body: "SSO sign-in loops back to the login screen after we rotated our IdP certificate. Also, can you refund a seat I added by mistake?",
      },
      {
        role: "ai",
        author: `${brand.name} AI Agent`,
        body: "For the SSO loop, confirm your IdP callback URL matches /auth/sso/callback exactly with no trailing slash and re-upload the active X.509 certificate under Workspace Settings → SSO.",
        citation: "Help Center · OAuth SSO Setup",
        tag: "Grounded · Quote verified",
      },
      {
        role: "system",
        author: "Guardrail Policy",
        body: "Decline topic matched: billing_refund (always_handoff). Private summary note attached and routed to Billing queue.",
      },
      {
        role: "team",
        author: "Alex (Support)",
        body: "Got the refund queued for that extra seat and verified your SSO cert rotation. Let us know if login looks clean now.",
        tag: "Seamless handoff",
      },
    ],
  },
  {
    id: "feedback",
    label: "Product Feedback",
    summary:
      "Autopilot detects a feature request inside a routine support thread, merges duplicates, and notifies voters when it ships.",
    guardrail: "Autopilot Signal Detection + Duplicate Clustering",
    citedSource: "Public Roadmap · CSV Export Improvements (47 votes)",
    linkedArtifact: "Feedback #214 → Task ENG-402 → Verified Changelog",
    channelOverride: {
      widget: {
        subject: "Widget thread · Export comments in CSV reports",
        customerHandle: "Samir Patel (Northstar Labs)",
        deliveryStatus: "Vote attached in real time",
      },
      email: {
        subject: "Question: Can CSV exports include internal comments?",
        customerHandle: "samir@northstar.example",
        deliveryStatus: "Subscriber added to Changelog alerts",
      },
      portal: {
        subject: "Portal request · Include comments in CSV export",
        customerHandle: "Samir Patel · 48th voter",
        deliveryStatus: "Linked to Planned Roadmap item",
      },
      github: {
        subject: "Issue #409 · Feature request: CSV comment columns",
        customerHandle: "@samirpatel · northstar/app",
        deliveryStatus: "Linked GitHub issue ↔ Feedback #214",
      },
    },
    turns: [
      {
        role: "customer",
        author: "Samir Patel",
        body: "We run weekly audits from CSV exports—is there a way to include ticket comments in the export file?",
      },
      {
        role: "ai",
        author: `${brand.name} AI Agent`,
        body: "Today CSV exports include metadata, assignees, and timestamps, but not full comment bodies. That exact request is already Planned on our public roadmap.",
        citation: "Roadmap · CSV Comment Export",
        tag: "Grounded · Roadmap cited",
      },
      {
        role: "system",
        author: "Autopilot Loop",
        body: "Detected feature request → merged with Feedback #214 (+1 vote, 48 total) and linked to Engineering task ENG-402.",
      },
      {
        role: "system",
        author: "Verified Release",
        body: "When ENG-402 ships, publishing the changelog automatically emails Samir and all 47 other customers who asked.",
      },
    ],
  },
  {
    id: "agency",
    label: "Agency Multi-Brand",
    summary:
      "Manage multiple client brands from one team while PostgreSQL RLS keeps each client's portal, help center, and AI strictly isolated.",
    guardrail: "PostgreSQL RLS + Brand-Scoped Knowledge Retrieval",
    citedSource: "Brand B Help Center · Launch Checklist (isolated)",
    linkedArtifact: "Client Brand B Portal + Project Board Task",
    channelOverride: {
      widget: {
        subject: "Client Brand B Widget · Pricing page copy update",
        customerHandle: "Clara Novak (Studio Sol)",
        deliveryStatus: "Scoped to Brand B workspace",
      },
      email: {
        subject: "Fwd: Update launch banner on help.studiosol.example",
        customerHandle: "clara@studiosol.example",
        deliveryStatus: "Routed via Brand B mailbox",
      },
      portal: {
        subject: "Studio Sol Portal · Launch copy sign-off",
        customerHandle: "Clara Novak · Brand B Portal",
        deliveryStatus: "Zero cross-brand data exposure",
      },
      github: {
        subject: "Issue #87 · Update hero metadata before Thursday",
        customerHandle: "@claranovak · studiosol/site",
        deliveryStatus: "Linked to Brand B sprint board",
      },
    },
    turns: [
      {
        role: "customer",
        author: "Clara Novak",
        body: "Can you swap the Q4 pricing copy on our client help center before Thursday's launch and track hours on the sprint?",
      },
      {
        role: "ai",
        author: `${brand.name} AI Agent`,
        body: "I found your Studio Sol Brand B launch checklist. Because updating live production copy requires approval, I drafted a task for your account lead.",
        citation: "Brand B Docs · Launch Checklist",
        tag: "Brand-isolated retrieval",
      },
      {
        role: "system",
        author: "Pending Action Approval",
        body: "Task draft created in Studio Sol board with time tracking enabled. Approved by account lead (single-use token).",
      },
      {
        role: "team",
        author: "Jordan (Agency Lead)",
        body: "Approved and scheduled for Wednesday afternoon—you can follow progress live in your Studio Sol portal.",
        tag: "1h 15m logged",
      },
    ],
  },
  {
    id: "devtools",
    label: "Dev Tools",
    summary:
      "Ingest GitHub bug reports and webhook questions into one queue, run remote MCP diagnostics, and turn patterns into docs.",
    guardrail: "Remote MCP Tool Policy (lookup: auto, write: ask)",
    citedSource: "API Docs · Webhook Retry Backoff & Signing",
    linkedArtifact: "MCP Diagnostics + GitHub Issue #412 + Knowledge Gap",
    channelOverride: {
      widget: {
        subject: "Docs Widget · Webhook retries stopping at attempt 3",
        customerHandle: "Devon Brooks (RelayDB)",
        deliveryStatus: "Cited OpenAPI spec + docs",
      },
      email: {
        subject: "Webhook delivery 502 retries stopping early",
        customerHandle: "devon@relaydb.example",
        deliveryStatus: "MCP lookup executed safely",
      },
      portal: {
        subject: "Ticket #2291 · Exponential backoff schedule",
        customerHandle: "Devon Brooks · Verified Dev",
        deliveryStatus: "Linked to engineering issue",
      },
      github: {
        subject: "Issue #412 · Webhook retries stop after 3 attempts",
        customerHandle: "@devonb · relaydb/sdk",
        deliveryStatus: "Synced bidirectionally with GitHub",
      },
    },
    turns: [
      {
        role: "customer",
        author: "Devon Brooks",
        body: "Our webhook receiver returned HTTP 400 during a schema deploy and retries stopped immediately instead of backing off.",
      },
      {
        role: "ai",
        author: `${brand.name} AI Agent`,
        body: "Exponential backoff retries apply to 5xx responses and network timeouts (up to 6 attempts). HTTP 4xx errors are treated as non-retryable client errors. I verified delivery #dlv_91a returned 400 via your webhook status tool.",
        citation: "API Docs · Webhook Delivery Policy",
        tag: "Remote MCP lookup",
      },
      {
        role: "system",
        author: "Knowledge Gap & Teach Loop",
        body: "Flagged missing note about 429 retry behavior → drafted Help Center snippet for 1-click teammate approval.",
      },
      {
        role: "team",
        author: "Priya (DevRel)",
        body: "Replayed your failed batch once the schema fix landed and added the 429 table to the webhook docs.",
        tag: "Resolved · Doc published",
      },
    ],
  },
];
