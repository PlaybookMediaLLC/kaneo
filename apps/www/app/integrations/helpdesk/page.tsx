import { brand } from "@kaneo/branding";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check } from "lucide-react";
import type { Metadata } from "next";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  PageFaqSection,
  SectionEyebrow,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { breadcrumbJsonLd, JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { connectorBySlug, connectorPath } from "@/lib/connectors";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Helpdesk coexistence and migration",
  description: `Run ${name} as your full helpdesk or connect Zendesk, Intercom, Salesforce, HubSpot, and Freshdesk for customer context, feedback sync, and zero-downtime migration.`,
  alternates: { canonical: "/integrations/helpdesk" },
});

const helpdeskConnectors: {
  slug: string;
  compareHref?: string;
  compareLabel?: string;
  coexistNote: string;
}[] = [
  {
    slug: "zendesk",
    compareHref: "/zendesk-alternative",
    compareLabel: `Compare ${name} vs Zendesk`,
    coexistNote:
      "Pull Zendesk user/org records and log linked feedback notes on tickets while shifting channels at your own pace.",
  },
  {
    slug: "intercom",
    compareHref: "/intercom-alternative",
    compareLabel: `Compare ${name} vs Intercom`,
    coexistNote:
      "Sync Intercom contact and company traits, post feedback links into threads, or move off $0.99/outcome AI billing.",
  },
  {
    slug: "salesforce",
    coexistNote:
      "Enrich inbox conversations and feature votes with Salesforce account tier and owner context, and sync notes back.",
  },
  {
    slug: "hubspot",
    coexistNote:
      "Match HubSpot contacts and companies by email so support and product prioritize work by real pipeline and customer value.",
  },
  {
    slug: "freshdesk",
    compareHref: "/freshdesk-alternative",
    compareLabel: `Compare ${name} vs Freshdesk`,
    coexistNote:
      "Connect with a Freshdesk API key in minutes to share customer context or consolidate off per-seat add-ons.",
  },
];

const migrationSteps = [
  {
    step: "01",
    title: "Connect your current helpdesk & sync context",
    body: "Link Zendesk, Intercom, Salesforce, HubSpot, or Freshdesk so customer profiles, plan metadata, and feedback links stay synchronized from day one — zero disruption to active queues.",
  },
  {
    step: "02",
    title: "Import docs, backlog, and knowledge sources",
    body: "Load your help center articles, PDFs, web pages, and historical issues (Jira, Linear, Trello, Plane, Planka, or via the REST API). Everything indexes into audience-scoped hybrid retrieval.",
  },
  {
    step: "03",
    title: "Validate AI behavior in Draft mode & pass the eval gate",
    body: "Configure Skills, guidance rules, and quote-only or always-handoff decline topics. Run the mandatory deterministic eval suite and verify draft replies before enabling Auto mode on any channel.",
  },
  {
    step: "04",
    title: "Cut over channels cleanly with zero downtime",
    body: "Verify your custom DKIM sending domain, turn on email forwarding or Gmail/Microsoft 365 sync, and swap in the embeddable widget when your team is ready — keeping every customer thread and vote intact.",
  },
];

const faqs = [
  {
    question: "Do we have to rip out Zendesk or Intercom on day one?",
    answer: `No. Many teams start by connecting Zendesk, Intercom, Salesforce, HubSpot, or Freshdesk for customer context, launching feedback boards, a public roadmap, and a changelog first, then moving email and chat channels over once the team is comfortable.`,
  },
  {
    question: "How does pricing differ if we consolidate onto one helpdesk?",
    answer: `Instead of paying per support seat plus $0.99 per AI resolution and separate subscriptions for feedback, status pages, and roadmaps, ${name} starts at $10/mo (Starter) and $40/mo (Growth, unlimited members, 5,000 AI replies included) with $0 unlimited BYOK replies on your own OpenAI, Anthropic, or OpenRouter key.`,
  },
  {
    question: "Can we test AI replies safely before customers ever see them?",
    answer: `Yes. Every channel supports off, draft, and auto modes independently. Draft replies stay isolated in an internal review queue, and enabling auto mode requires passing the workspace's deterministic pre-auto eval run.`,
  },
  {
    question:
      "Can the AI agent still read data from our legacy helpdesk or CRM?",
    answer: `Yes. Alongside native customer context connectors, you can register Remote MCP servers with lookup-only or human-approved ('ask') policies so the AI agent can check legacy tickets or account state safely.`,
  },
  {
    question:
      "What channels are supported when running as our primary helpdesk?",
    answer:
      "Web messenger widget (10+ frameworks + 4 native mobile SDKs), two-way email (Gmail, Microsoft 365, IMAP/SMTP, inbound MIME + DKIM), customer portal, Voice AI (Twilio, SIP, WebRTC), WhatsApp Business, Instagram DM, Facebook Messenger, Discord, Twilio SMS, GitHub issues inbox, and Slack Q&A & Operator. X/Twitter DMs, Telegram, and LINE are not currently supported.",
  },
];

export default function HelpdeskIntegrationsPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name, path: "/" },
          { name: "Integrations", path: "/integrations" },
          { name: "Helpdesk coexistence", path: "/integrations/helpdesk" },
        ])}
      />
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <div className="container-site pt-8">
          <a
            href="/integrations"
            className="link-quiet inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Browse all integrations
          </a>
        </div>

        <EditorialHero
          eyebrow="HELPDESK COEXISTENCE & MIGRATION"
          title="Run as your full helpdesk — or connect & migrate cleanly"
          highlight="connect & migrate cleanly"
          description={`Use ${name} as your complete shared inbox, AI customer agent, help center, and feedback platform — or connect Zendesk, Intercom, Salesforce, HubSpot, or Freshdesk to keep customer context synced while transitioning at your own speed.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/fin-alternative", label: `Compare vs Fin` }}
          badges={[
            "Zendesk · Intercom · Salesforce · HubSpot · Freshdesk",
            "Zero-downtime staged cutover",
            "Unlimited seats from Growth up",
          ]}
        />

        <section
          aria-labelledby="modes-title"
          className="container-site py-16 md:py-24"
        >
          <SectionEyebrow
            left="TWO DEPLOYMENT MODES"
            right="FULL STACK OR COEXISTENCE"
            accent
          />
          <h2
            id="modes-title"
            className="mt-6 max-w-3xl text-display-sm md:text-display-md"
          >
            Choose the path that matches your team today
          </h2>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <FrameMarked
              tone="signal"
              className="flex flex-col justify-between p-8"
            >
              <div>
                <p className="eyebrow-mono text-foreground">
                  OPTION 01 · COMPLETE PLATFORM
                </p>
                <h3 className="mt-3 text-2xl font-normal tracking-tight text-foreground">
                  Run {name} as your full helpdesk
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                  Replace fragmented support seats, per-outcome AI fees, and
                  separate feedback tools with one unified workspace.
                </p>
                <ul className="mt-6 space-y-3 border-t border-border pt-6 text-sm text-foreground">
                  {[
                    "Shared inbox for web widget, email (Gmail/M365/IMAP + DKIM), portal, Voice AI, WhatsApp/IG/Messenger/Discord/SMS, Slack, and GitHub issues",
                    "Grounded AI Customer Agent with hard retrieval gates, citations, Skills, and eval gates",
                    "Built-in Help Center, Status Page, Feedback Boards, Public Roadmap, Changelog, and Projects",
                    "Flat pricing ($10 / $40 / $120) with unlimited members from Growth up and $0 unlimited BYOK AI",
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <Check
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-foreground"
                      />
                      <span className="leading-relaxed text-muted-foreground">
                        {point}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-8 flex flex-wrap gap-3 border-t border-border pt-6">
                <a
                  href="/product/inbox"
                  className="link-quiet inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
                >
                  Explore the inbox
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </a>
                <a
                  href="/pricing"
                  className="link-quiet inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                >
                  Compare plans
                </a>
              </div>
            </FrameMarked>

            <FrameMarked
              tone="surface"
              className="flex flex-col justify-between p-8"
            >
              <div>
                <p className="eyebrow-mono">OPTION 02 · SIDE-BY-SIDE</p>
                <h3 className="mt-3 text-2xl font-normal tracking-tight text-foreground">
                  Connect &amp; migrate gradually from your current helpdesk
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                  Keep existing queues running while you sync customer context,
                  capture product feedback, and validate AI quality in Draft
                  mode.
                </p>
                <ul className="mt-6 space-y-3 border-t border-border pt-6 text-sm">
                  {[
                    "Pull contact, company, and plan attributes from Zendesk, Intercom, Salesforce, HubSpot, or Freshdesk",
                    "Write linked feedback and status notes back to existing support threads and CRM timelines",
                    "Launch public feedback boards, roadmap, changelog, and status page immediately alongside your helpdesk",
                    "Bridge custom internal or legacy ticket queries via Remote MCP with read-only or approval-gated tools",
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <Check
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                      />
                      <span className="leading-relaxed text-muted-foreground">
                        {point}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-8 flex flex-wrap gap-3 border-t border-border pt-6">
                <a
                  href={connectorPath("custom-mcp")}
                  className="link-quiet inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
                >
                  Explore Remote MCP connectors
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </a>
                <a
                  href="/alternatives"
                  className="link-quiet inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                >
                  See all comparisons
                </a>
              </div>
            </FrameMarked>
          </div>
        </section>

        <section
          aria-labelledby="supported-helpdesks-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="SUPPORTED PLATFORMS"
              right="5 NATIVE CONNECTORS"
            />
            <h2
              id="supported-helpdesks-title"
              className="mt-6 max-w-2xl text-display-sm md:text-display-md"
            >
              Native connectors for major helpdesks and CRMs
            </h2>

            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {helpdeskConnectors.map((item) => {
                const connector = connectorBySlug[item.slug];
                if (!connector) return null;
                return (
                  <div
                    key={connector.slug}
                    className="flex flex-col justify-between border border-border bg-card p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="eyebrow-mono">
                          {connector.authMethod}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {connector.plans}
                        </span>
                      </div>
                      <h3 className="mt-4 text-xl font-medium text-foreground">
                        {connector.name}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {item.coexistNote}
                      </p>
                    </div>
                    <div className="mt-6 flex flex-col gap-2 border-t border-border pt-4 text-sm">
                      <a
                        href={connectorPath(connector.slug)}
                        className="link-quiet inline-flex items-center justify-between font-medium text-foreground"
                      >
                        <span>{connector.name} connector details</span>
                        <ArrowUpRight className="size-4" aria-hidden="true" />
                      </a>
                      {item.compareHref && item.compareLabel && (
                        <a
                          href={item.compareHref}
                          className="link-quiet inline-flex items-center justify-between text-muted-foreground hover:text-foreground"
                        >
                          <span>{item.compareLabel}</span>
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="migration-steps-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="ZERO-DOWNTIME MIGRATION"
              right="4 STEPS TO CUT OVER"
              accent
            />
            <div className="mt-6 grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
              <div>
                <h2
                  id="migration-steps-title"
                  className="text-display-sm md:text-display-md"
                >
                  Move on your timeline without dropping a single customer
                  thread
                </h2>
                <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
                  Every step is reversible. Keep your legacy inbox active while
                  your team tests knowledge retrieval, eval suites, and DKIM
                  email routing in parallel.
                </p>
              </div>
              <FrameMarked tone="surface" className="divide-y divide-border">
                {migrationSteps.map((item) => (
                  <div key={item.step} className="flex gap-5 p-6">
                    <span className="w-7 shrink-0 pt-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                      {item.step}
                    </span>
                    <div>
                      <h3 className="text-base font-medium text-foreground">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {item.body}
                      </p>
                    </div>
                  </div>
                ))}
              </FrameMarked>
            </div>
          </div>
        </section>

        <PageFaqSection
          id="helpdesk-faq"
          title="Helpdesk migration FAQs"
          description="Common questions from teams coexisting with or moving off legacy helpdesks."
          items={faqs}
        />

        <EditorialCta
          eyebrow="READY TO COMPARE?"
          title="Keep your workflow, drop the per-seat and per-outcome tax"
          description="Start a 14-day free trial with no credit card required, or talk to our team about migrating from Zendesk, Intercom, or Freshdesk."
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/demo", label: "Talk to us" }}
        />
      </main>
      <Footer />
    </>
  );
}
