"use client";

import { brand } from "@kaneo/branding";
import {
  Bot,
  CheckCircle2,
  GitPullRequest,
  Globe,
  Mail,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { FrameMarked } from "@/components/editorial";
import { cn } from "@/lib/utils";

type ChannelId = "widget" | "email" | "portal" | "github";
type UseCaseId = "saas" | "feedback" | "agency" | "devtools";

type ChannelMeta = {
  id: ChannelId;
  label: string;
  badge: string;
  headerTitle: string;
  headerSub: string;
  ingestionNote: string;
  icon: typeof MessageSquare;
};

type MessageTurn = {
  role: "customer" | "ai" | "system" | "team";
  author: string;
  body: string;
  citation?: string;
  tag?: string;
};

type UseCaseScenario = {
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

const CHANNELS: ChannelMeta[] = [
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

const USE_CASES: UseCaseScenario[] = [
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

export function DemoSandbox() {
  const [channelId, setChannelId] = useState<ChannelId>("widget");
  const [useCaseId, setUseCaseId] = useState<UseCaseId>("saas");
  const [visibleSteps, setVisibleSteps] = useState(USE_CASES[0].turns.length);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const timerId of timersRef.current) {
      window.clearTimeout(timerId);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const channel = CHANNELS.find((c) => c.id === channelId) ?? CHANNELS[0];
  const scenario = USE_CASES.find((u) => u.id === useCaseId) ?? USE_CASES[0];
  const meta = scenario.channelOverride[channelId];
  const ChannelIcon = channel.icon;

  const selectChannel = (id: ChannelId) => {
    clearTimers();
    setChannelId(id);
    setVisibleSteps(scenario.turns.length);
  };

  const selectUseCase = (id: UseCaseId) => {
    clearTimers();
    const nextScenario = USE_CASES.find((u) => u.id === id) ?? USE_CASES[0];
    setUseCaseId(id);
    setVisibleSteps(nextScenario.turns.length);
  };

  const replay = () => {
    clearTimers();
    const totalTurns = scenario.turns.length;
    if (
      totalTurns <= 1 ||
      (typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      setVisibleSteps(totalTurns);
      return;
    }
    setVisibleSteps(1);
    for (let step = 2; step <= totalTurns; step++) {
      const delay = 450 + (step - 2) * 500;
      const timerId = window.setTimeout(() => {
        setVisibleSteps(step);
      }, delay);
      timersRef.current.push(timerId);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="border border-border bg-stone-50 p-4 dark:bg-ink-900">
          <p className="eyebrow-mono">1. PICK A CHANNEL</p>
          <div
            role="group"
            aria-label="Demo channel"
            className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {CHANNELS.map((item) => {
              const Icon = item.icon;
              const active = item.id === channelId;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectChannel(item.id)}
                  className={cn(
                    "flex min-h-10 cursor-pointer items-center justify-center gap-2 border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border border-border bg-stone-50 p-4 dark:bg-ink-900">
          <p className="eyebrow-mono">2. PICK A USE CASE</p>
          <div
            role="group"
            aria-label="Demo use case"
            className="mt-3 grid grid-cols-2 gap-2"
          >
            {USE_CASES.map((item) => {
              const active = item.id === useCaseId;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectUseCase(item.id)}
                  className={cn(
                    "min-h-10 cursor-pointer border px-3 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <FrameMarked tone="surface" className="flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="grid size-8 place-items-center border border-border bg-stone-50 dark:bg-ink-900">
                <ChannelIcon
                  className="size-4 text-foreground"
                  aria-hidden="true"
                />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">
                  {meta.subject}
                </p>
                <p className="text-xs text-muted-foreground">
                  {meta.customerHandle} · {channel.headerTitle}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="border border-border bg-stone-50 px-2 py-0.5 font-mono text-[11px] text-foreground dark:bg-ink-900">
                {channel.badge}
              </span>
              <button
                type="button"
                onClick={replay}
                className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 border border-border bg-background px-2.5 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                Replay
              </button>
            </div>
          </div>

          <div aria-live="polite" className="flex-1 space-y-4 p-5 md:p-6">
            {scenario.turns.slice(0, visibleSteps).map((turn) => {
              const turnKey = `${useCaseId}-${turn.role}-${turn.author}-${turn.body.slice(0, 24)}`;
              if (turn.role === "system") {
                return (
                  <div
                    key={turnKey}
                    className="flex items-start gap-2.5 border border-dashed border-border bg-background px-4 py-3 text-xs"
                  >
                    <Sparkles
                      className="mt-0.5 size-3.5 shrink-0 text-foreground"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-mono font-medium uppercase text-foreground">
                        {turn.author}:{" "}
                      </span>
                      <span className="text-muted-foreground">{turn.body}</span>
                    </div>
                  </div>
                );
              }

              const isCustomer = turn.role === "customer";
              const isAi = turn.role === "ai";

              return (
                <div
                  key={turnKey}
                  className={cn(
                    "border p-4",
                    isCustomer
                      ? "border-border bg-background"
                      : isAi
                        ? "border-foreground/25 bg-background"
                        : "border-border bg-stone-50 dark:bg-ink-850",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
                      {isAi ? (
                        <Bot className="size-3.5" aria-hidden="true" />
                      ) : (
                        <User className="size-3.5" aria-hidden="true" />
                      )}
                      {turn.author}
                    </span>
                    {turn.tag && (
                      <span
                        className={cn(
                          "px-2 py-0.5 font-mono text-[10px] font-medium",
                          isAi
                            ? "bg-signal text-ink-950"
                            : "border border-border text-muted-foreground",
                        )}
                      >
                        {turn.tag}
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-foreground/90">
                    {turn.body}
                  </p>
                  {turn.citation && (
                    <p className="mt-3 inline-flex items-center gap-1.5 border border-border bg-stone-50 px-2.5 py-1 font-mono text-[11px] text-muted-foreground dark:bg-ink-900">
                      <CheckCircle2
                        className="size-3 text-foreground"
                        aria-hidden="true"
                      />
                      Cited source: {turn.citation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </FrameMarked>

        <FrameMarked
          tone="signal"
          className="flex flex-col justify-between p-6"
        >
          <div>
            <p className="eyebrow-mono inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block size-1.5 bg-signal"
              />
              UNDER THE HOOD
            </p>
            <h3 className="mt-3 text-xl font-normal text-foreground">
              {scenario.label} via {channel.label}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {scenario.summary}
            </p>

            <dl className="mt-6 space-y-4 border-t border-border pt-5 text-sm">
              <div>
                <dt className="eyebrow-mono">CHANNEL MECHANISM</dt>
                <dd className="mt-1 text-foreground">
                  {channel.ingestionNote}
                </dd>
              </div>
              <div>
                <dt className="eyebrow-mono">GUARDRAIL ENFORCED</dt>
                <dd className="mt-1 inline-flex items-start gap-2 text-foreground">
                  <ShieldCheck
                    className="mt-0.5 size-4 shrink-0 text-foreground"
                    aria-hidden="true"
                  />
                  <span>{scenario.guardrail}</span>
                </dd>
              </div>
              <div>
                <dt className="eyebrow-mono">GROUNDING SOURCE</dt>
                <dd className="mt-1 font-mono text-xs text-muted-foreground">
                  {scenario.citedSource}
                </dd>
              </div>
              <div>
                <dt className="eyebrow-mono">PRODUCT LOOP ARTIFACT</dt>
                <dd className="mt-1 font-mono text-xs text-muted-foreground">
                  {scenario.linkedArtifact}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 border-t border-border pt-4 font-mono text-xs text-muted-foreground">
            Status:{" "}
            <span className="text-foreground">{meta.deliveryStatus}</span>
          </div>
        </FrameMarked>
      </div>
    </div>
  );
}
