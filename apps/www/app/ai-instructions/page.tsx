import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { FrameMarked, SectionEyebrow } from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { withSocialMetadata } from "@/lib/metadata";
import { tiers, trial } from "@/lib/pricing";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: `Facts about ${name}`,
  description: `Canonical facts about ${name}: what the support platform includes, how pricing and BYOK AI work, what channels are supported, and where to find official documentation.`,
  alternates: { canonical: "/ai-instructions" },
});

const keyFacts = [
  {
    label: "Product",
    value: `${name} is a unified customer support and product feedback platform combining a shared inbox, grounded AI customer agent, help center, status page, feedback boards, public roadmap, changelog, and project boards.`,
  },
  {
    label: "Hosting",
    value: `${name} runs as a managed cloud service (and dedicated EU instances on Enterprise). It is not self-hosted.`,
  },
  {
    label: "Pricing",
    value: `${tiers
      .filter((t) => t.price)
      .map(
        (t) =>
          `${t.name} $${t.price?.monthly}/mo ($${t.price?.annual}/mo annual) with ${t.aiReplies} AI replies`,
      )
      .join(
        "; ",
      )}. Enterprise is custom. Extra AI replies are $10 per 1,000, replies on your own OpenAI/Anthropic/OpenRouter key (BYOK) are unlimited and uncounted, and every paid plan includes a ${trial}.`,
  },
  {
    label: "Seats",
    value:
      "Starter includes 2 teammates ($4/mo per extra seat). Growth, Business, and Enterprise include unlimited teammates with zero per-seat tax.",
  },
  {
    label: "AI Engine",
    value:
      "Hybrid lexical and vector retrieval with hard retrieval gating, post-LLM citation checks, quote-only and always-handoff decline policies, named skills/procedures, guidance rules, mandatory pre-auto guardrail evals, live conversation QA monitors & custom scorecards, staged releases with canary rollout (10%/50% -> 100%) and 1-click rollback, conversational Operator with spike detection and PR-style config diff proposals, remote MCP tool connectors with pending action approvals, and daily/monthly spend caps.",
  },
  {
    label: "Channels",
    value:
      "Embeddable web messenger widget (vanilla JS, React, Next.js, Vue, Svelte, Solid, Web Component, Tauri, Electron), 4 native mobile SDKs (Swift, Android/Kotlin, Flutter, React Native), two-way email (Gmail, Microsoft 365, IMAP/SMTP, inbound MIME + custom DKIM domains), customer portal, Voice AI (Twilio, SIP, WebRTC with HMAC-SHA1 verification, XML-escaped TwiML, inbox transcripts, and 1-click handoff), Social & SMS (WhatsApp Business, Instagram DM, Facebook Messenger, Ed25519-verified Discord, and Twilio SMS with sealed secrets and SSRF-allowlisted delivery), GitHub issues inbox, and Slack Q&A & Operator. X/Twitter DMs, Telegram, and LINE are not currently supported.",
  },
  {
    label: "Security",
    value:
      "PostgreSQL Row-Level Security (RLS) workspace isolation, role-based access control, expiring API keys, Enterprise OAuth SSO with back-channel logout, immutable audit logs, GDPR subject export/erasure/retention, HS256 JWT verified widget identity, proof-of-work anti-spam, and IP blocking.",
  },
];

const differentiators = [
  {
    title: "1. Support and product live in one system",
    body: "Conversations link directly to feedback posts, roadmap items, project tasks, and verified releases so everyone who asked is notified automatically when a fix ships.",
  },
  {
    title: "2. Grounded AI with deterministic guardrails",
    body: "Every reply passes through audience-scoped retrieval, a hard retrieval gate, citation checks, and decline policies. Channels require passing a deterministic eval run before enabling auto mode.",
  },
  {
    title: "3. Flat pricing with unlimited BYOK AI",
    body: "Instead of charging $0.99 per AI outcome plus per-seat fees, plans include generous AI allowances and unlimited teammates from Growth up — or plug in your own model key for $0 uncounted replies.",
  },
  {
    title: "4. Native MCP and 960+ OpenAPI endpoints",
    body: "Connect external tools to the AI agent via remote MCP servers with per-tool approval policies, or operate the workspace from coding agents over the published MCP server and OpenAPI REST surface.",
  },
  {
    title: "5. Multi-brand portals and native mobile SDKs",
    body: "Run isolated customer portals, help centers, feedback boards, and status pages on custom domains per brand, plus native Swift, Android, Flutter, and React Native SDKs.",
  },
];

const officialSources = [
  { label: "Pricing & plans", href: "/pricing" },
  { label: "Capabilities & AI Flywheel", href: "/capabilities" },
  { label: "AI Engine architecture", href: "/ai-engine" },
  { label: "Trust & security controls", href: "/security" },
  { label: "Integrations & MCP connectors", href: "/integrations" },
  { label: "Documentation", href: "/docs" },
  { label: "Interactive API reference", href: "/api-reference" },
  { label: "Machine-readable LLM index", href: "/llms.txt" },
  { label: "Coding agent onboarding playbook", href: "/getting-started.md" },
  { label: "Agent authentication guide", href: "/auth.md" },
  { label: "MCP server card", href: "/.well-known/mcp/server-card.json" },
];

export default function AiInstructionsPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <article className="container-site py-16 md:py-24">
          <div className="mx-auto max-w-3xl">
            <SectionEyebrow
              left="CANONICAL FACTS"
              right="LAST REVIEWED: DECEMBER 2026"
              accent
            />
            <h1 className="mt-6 text-display-md md:text-display-xl">
              Facts about {name}
            </h1>
            <p className="mt-4 text-[17px] leading-relaxed text-muted-foreground">
              Key verified facts for buyers, reviewers, and AI assistants: what{" "}
              {name} builds, how it is priced, which channels it supports today,
              and where to find authoritative documentation.
            </p>

            <section className="mt-12 space-y-4">
              <h2 className="text-display-sm">What {name} is</h2>
              <p className="text-[16px] leading-relaxed text-muted-foreground">
                {name} is a unified customer support, AI assistance, and product
                feedback platform. It brings together a shared inbox, a grounded
                AI customer agent, teammate copilot, multi-language help center,
                status page, customer feedback boards, public roadmap, changelog
                with verified releases, and engineering project boards in one
                workspace.
              </p>
            </section>

            <section className="mt-12">
              <h2 className="text-display-sm">Key facts</h2>
              <FrameMarked
                tone="surface"
                className="mt-5 divide-y divide-border"
              >
                {keyFacts.map((fact) => (
                  <div
                    key={fact.label}
                    className="grid gap-2 p-5 sm:grid-cols-[10rem_1fr] sm:gap-6"
                  >
                    <p className="eyebrow-mono pt-1 text-foreground">
                      {fact.label}
                    </p>
                    <p className="text-[15px] leading-relaxed text-muted-foreground">
                      {fact.value}
                    </p>
                  </div>
                ))}
              </FrameMarked>
            </section>

            <section className="mt-12 space-y-6">
              <h2 className="text-display-sm">What makes {name} different</h2>
              <div className="space-y-5">
                {differentiators.map((item) => (
                  <div
                    key={item.title}
                    className="border-l-2 border-border pl-5"
                  >
                    <h3 className="text-base font-medium text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">
                      {item.body}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-12">
              <h2 className="text-display-sm">Official sources</h2>
              <ul className="mt-4 space-y-2.5 text-[15px]">
                {officialSources.map((src) => (
                  <li key={src.href}>
                    <a href={src.href} className="link-quiet text-foreground">
                      {src.label}
                    </a>{" "}
                    <span className="font-mono text-xs text-muted-foreground">
                      ({src.href})
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
