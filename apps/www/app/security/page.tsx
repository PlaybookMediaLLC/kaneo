import { brand } from "@kaneo/branding";
import { Check, Lock, Shield, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { SectionNav } from "@/components/landing/section-nav";
import { withSocialMetadata } from "@/lib/metadata";
import { trustNav } from "@/lib/section-navs";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Security & Trust",
  description: `Safe AI built on control: deterministic retrieval and citation guards, PostgreSQL row-level security, expiring API keys, GDPR export and erasure, and dedicated EU Enterprise hosting on ${name}.`,
  alternates: { canonical: "/security" },
});

const youDefine = [
  "Knowledge visibility ceilings (public customer docs vs internal team-only notes)",
  "Decline topics and escalation rules (quote_only vs always_handoff)",
  "Per-channel AI rollout stage (off, draft review queue, or auto)",
  "Per-tool approval rules for remote MCP connectors (lookup, ask, auto_write, disabled)",
  "Daily and monthly AI spend budgets plus degraded-model fallback behavior",
  "Workspace roles, API key expiration dates, and customer data retention periods",
];

const weEnsure = [
  "Hard retrieval gating: if no qualifying source matches, generation is blocked",
  "Post-LLM citation checks and confidence thresholds before any auto reply sends",
  "Mandatory deterministic guardrail eval pass before enabling auto mode on a channel",
  "Runaway loop protection capped at 5 AI replies per customer per hour across conversations",
  "PostgreSQL Row-Level Security (RLS) scoping every support and feedback query to one workspace",
  "Single-use approval tokens on pending write actions, immutable audit logs, and HS256 JWT widget verification",
];

const aiGuardrails = [
  {
    index: "01",
    title: "Hard retrieval gate",
    body: "Every customer question queries your audience-scoped knowledge index first. If retrieval returns no qualifying sources, the agent hands off cleanly instead of guessing.",
  },
  {
    index: "02",
    title: "Citation & confidence guard",
    body: "Replies are validated against retrieved sources and your configured confidence threshold (0.50–0.99) before reaching a customer.",
  },
  {
    index: "03",
    title: "Decline policies",
    body: "Mark sensitive topics such as billing refunds, legal claims, or account deletion as quote_only or always_handoff so the assistant escalates deterministically.",
  },
  {
    index: "04",
    title: "Draft-mode isolation & eval gate",
    body: "Roll out AI per channel starting in isolated draft mode. Enabling auto mode requires passing a deterministic policy evaluation run first.",
  },
  {
    index: "05",
    title: "Pending action approvals",
    body: "Remote MCP tools that mutate external systems can require human confirmation with single-use approval tokens and parameter previews in the inbox.",
  },
  {
    index: "06",
    title: "Runaway & budget caps",
    body: "Per-customer hourly reply caps (5 AI replies/hr across conversations) plus daily and monthly workspace spend budgets prevent unexpected loops or runaway token usage.",
  },
];

// Controls that exist in production code today. No third-party certifications are claimed.
const controls = [
  {
    title: "Roles and permissions",
    body: "Built-in roles and a shared permission vocabulary. The API enforces every permission; hiding a button is never the check.",
  },
  {
    title: "API keys you control",
    body: "API keys act as the person who created them, can carry an expiry date, and can be revoked at any time.",
  },
  {
    title: "Single sign-on",
    body: "On Enterprise, sign in through your identity provider with OAuth, including back-channel logout.",
  },
  {
    title: "Audit log",
    body: "Sensitive changes are recorded with who made them and when.",
  },
  {
    title: "Workspace isolation",
    body: "Support, feedback and help-center data is protected by row-level security in PostgreSQL, and every request is scoped to one workspace.",
  },
  {
    title: "Privacy tooling",
    body: "Export a customer's data as a ZIP archive, erase it, redact messages and set retention policies.",
  },
  {
    title: "Abuse protection",
    body: "Spam and IP blocks, proof-of-work anti-spam checks and HS256 JWT verified identity for the widget.",
  },
  {
    title: "BYOK provider keys",
    body: "Bring your own encrypted OpenAI, Anthropic, or OpenRouter API key so inference runs under your own vendor data agreement.",
  },
];

const securityFaqs = [
  {
    question: "How is customer data isolated between workspaces?",
    answer:
      "Every support, feedback, help-center, and assistant query executes inside a workspace-scoped transaction enforced by PostgreSQL Row-Level Security (RLS). On Enterprise, you can run on a dedicated single-tenant instance with its own PostgreSQL database hosted in the EU.",
  },
  {
    question:
      "Does the AI agent ever read internal team notes when replying to customers?",
    answer:
      "No. Retrieval enforces strict public vs team visibility ceilings before context ever enters the prompt, keeping internal teammate notes and private docs out of customer-facing replies.",
  },
  {
    question: "Are my support conversations used to train AI models?",
    answer:
      "We do not train foundation models on your workspace data. You can also connect your own OpenAI, Anthropic, or OpenRouter key (BYOK) so model requests execute directly under your organization's provider contract.",
  },
  {
    question: "Which compliance certifications do you currently hold?",
    answer: `We publish only security and privacy controls that exist in production code today rather than claiming third-party audit badges we have not yet completed. For teams with strict residency or procurement requirements, Enterprise provides a dedicated EU instance, OAuth SSO with back-channel logout, daily restore-tested backups, and direct engineering review.`,
  },
  {
    question: "How do I report a security vulnerability?",
    answer: `Email ${brand.supportEmail} with subject "Security report" and reproduction details. Reports go directly to our engineering team for triage and coordinated disclosure.`,
  },
];

export default function SecurityPage() {
  return (
    <>
      <Navbar />
      <SectionNav {...trustNav} current="/security" />
      <main className="min-h-screen overflow-x-clip bg-background text-foreground">
        <EditorialHero
          eyebrow="TRUST &amp; RELIABILITY"
          title="Safe AI, built on control"
          highlight="control"
          description={`Deterministic AI guardrails, PostgreSQL row-level security, and privacy controls engineered into every ${name} workspace — plus dedicated EU instances on Enterprise.`}
          primaryCta={{ href: "#guardrails", label: "Inspect AI guardrails" }}
          secondaryCta={{
            href: "/contact-sales",
            label: "Request security review",
          }}
          badges={[
            "PostgreSQL RLS isolation",
            "Mandatory pre-auto eval gate",
            "Dedicated EU hosting on Enterprise",
          ]}
        />

        <section
          aria-labelledby="responsibility-title"
          className="py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="SHARED CONTROL MODEL"
              right="POLICY &amp; ENFORCEMENT"
              accent
            />
            <SectionSplitHeading
              id="responsibility-title"
              lead="Clear boundaries between"
              accent="what you define and what the platform enforces"
              className="mt-6"
            />
            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              <FrameMarked tone="surface" className="p-6 md:p-8">
                <div className="flex items-center gap-2.5">
                  <Shield
                    className="size-4 text-foreground"
                    aria-hidden="true"
                  />
                  <h3 className="text-xl font-normal text-foreground">
                    You define
                  </h3>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Your team sets policy, scope, rollout speed, and budget limits
                  per workspace and channel.
                </p>
                <ul className="mt-6 space-y-3 border-t border-border pt-5 text-sm">
                  {youDefine.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-foreground"
                        aria-hidden="true"
                      />
                      <span className="text-foreground/90">{item}</span>
                    </li>
                  ))}
                </ul>
              </FrameMarked>

              <FrameMarked tone="signal" className="p-6 md:p-8">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck
                    className="size-4 text-foreground"
                    aria-hidden="true"
                  />
                  <h3 className="text-xl font-normal text-foreground">
                    We ensure
                  </h3>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Deterministic runtime checks enforce those boundaries at the
                  API, retrieval, tool, and database layers.
                </p>
                <ul className="mt-6 space-y-3 border-t border-border pt-5 text-sm">
                  {weEnsure.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-foreground"
                        aria-hidden="true"
                      />
                      <span className="text-foreground/90">{item}</span>
                    </li>
                  ))}
                </ul>
              </FrameMarked>
            </div>
          </div>
        </section>

        <section
          id="guardrails"
          aria-labelledby="guardrails-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="SECURE BY DESIGN"
              right="DETERMINISTIC AI GUARDRAILS"
            />
            <SectionSplitHeading
              id="guardrails-title"
              lead="AI safety enforced in code,"
              accent="not left to prompt wording alone"
              className="mt-6"
            />
            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {aiGuardrails.map((item) => (
                <div
                  key={item.index}
                  className="border border-border bg-stone-50 p-6 dark:bg-ink-900"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    {item.index}
                  </span>
                  <h3 className="mt-3 text-lg font-medium text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="controls-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="VERIFIED PLATFORM CONTROLS"
              right="SHIPPED IN PRODUCTION"
            />
            <SectionSplitHeading
              id="controls-title"
              lead="Your customers' data, under your control"
              description="Every security and privacy control listed below is implemented in production code today."
              className="mt-6"
            />
            <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {controls.map((control) => (
                <li
                  key={control.title}
                  className="border border-border bg-stone-50 p-6 dark:bg-ink-900"
                >
                  <h3 className="text-[16px] font-medium tracking-[-0.01em] text-foreground">
                    {control.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                    {control.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          aria-labelledby="posture-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <FrameMarked tone="surface" className="p-6 md:p-10">
              <div className="grid gap-8 lg:grid-cols-[1fr_1fr] lg:items-start">
                <div>
                  <span className="eyebrow-mono inline-flex items-center gap-2">
                    <Lock className="size-3.5" aria-hidden="true" />
                    HONEST COMPLIANCE &amp; RESIDENCY POSTURE
                  </span>
                  <h2 id="posture-title" className="mt-4 text-display-sm">
                    Verifiable architecture over unverified badges
                  </h2>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                    We do not claim third-party certifications we have not yet
                    obtained. Instead, we give security teams full transparency
                    into the controls running in production today and offer
                    isolated single-tenant infrastructure when your review
                    requires it.
                  </p>
                </div>
                <div className="space-y-4 border-t border-border pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                  <h3 className="text-sm font-medium text-foreground">
                    Enterprise isolation &amp; disclosure
                  </h3>
                  <ul className="space-y-2.5 text-sm text-muted-foreground">
                    <li>
                      • Dedicated single-tenant instance with its own PostgreSQL
                      database hosted in the EU
                    </li>
                    <li>
                      • Daily automated backups with regular restore testing
                    </li>
                    <li>
                      • OAuth single sign-on with your identity provider and
                      back-channel logout
                    </li>
                    <li>
                      • Bring-your-own-key (BYOK) LLM routing under your own
                      provider data agreement
                    </li>
                  </ul>
                  <p className="pt-2 text-sm text-muted-foreground">
                    Found a vulnerability?{" "}
                    <a
                      href={`mailto:${brand.supportEmail}?subject=Security%20report`}
                      className="link-quiet text-foreground"
                    >
                      Report it privately to {brand.supportEmail}
                    </a>
                    .
                  </p>
                </div>
              </div>
            </FrameMarked>
          </div>
        </section>

        <PageFaqSection
          title="Security &amp; Trust FAQs"
          description="Straight answers for security questionnaires and vendor reviews."
          items={securityFaqs}
        />

        <EditorialCta
          eyebrow="SECURITY REVIEW READY"
          title={`Walk through ${name}'s architecture with engineering`}
          description="Need details on PostgreSQL RLS, GDPR workflows, BYOK encryption, or dedicated EU Enterprise hosting? Talk directly with the team."
          primaryCta={{ href: "/contact-sales", label: "Contact sales" }}
          secondaryCta={{ href: "/pricing", label: "See Enterprise plan" }}
        />
      </main>
      <Footer />
    </>
  );
}
