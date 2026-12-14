import { brand } from "@kaneo/branding";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  PageFaqSection,
  SectionEyebrow,
} from "@/components/editorial";
import { ConnectorDirectory } from "@/components/integrations/connector-directory";
import { Footer } from "@/components/landing/footer";
import { breadcrumbJsonLd, JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { Button } from "@/components/ui/button";
import {
  connectorBySlug,
  connectorList,
  connectorPath,
} from "@/lib/connectors";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Integrations & connectors",
  description: `Connect ${name} with ${connectorList.length} tools across issue trackers, helpdesks, CRMs, chat, billing, webhooks, REST API, and Remote MCP servers.`,
  alternates: { canonical: "/integrations" },
});

const helpdeskSlugs = ["zendesk", "intercom", "salesforce", "hubspot"] as const;

const faqs = [
  {
    question: "Can I use this alongside my existing helpdesk or CRM?",
    answer: `Yes. Connect Zendesk, Intercom, Salesforce, HubSpot, or Freshdesk to pull customer context and sync feedback notes while you keep your current inbox, or migrate channels into ${name} at your own pace.`,
  },
  {
    question: "How do Remote MCP connectors work with the AI Customer Agent?",
    answer: `You can register up to 100 Remote MCP servers per workspace with encrypted credentials and set per-tool policies (lookup, ask, auto_write, or disabled). Write actions set to ask require a single-use teammate approval token before they execute.`,
  },
  {
    question: "Do OAuth integrations require my own app credentials?",
    answer:
      "Workspace OAuth connections such as Jira, Linear, Zendesk, Intercom, Salesforce, and HubSpot are configured with your own OAuth app credentials via workspace settings or the REST API so tokens remain scoped to your organization.",
  },
  {
    question: "Which plan includes integrations, webhooks, and MCP?",
    answer:
      "Chat notifications (Slack, Teams, Discord, Mattermost, Telegram, ntfy), GitHub/GitLab/Gitea issue sync, and project importers are included on every plan. Issue tracker sync, CRM/helpdesk connectors, Stripe, Segment, webhooks, REST API, and MCP start on Growth ($40/mo, unlimited members).",
  },
  {
    question: "What if the tool I need is not in the directory?",
    answer:
      "Connect any internal API or third-party service through Custom Remote MCP connectors, signed HTTPS webhooks, the OpenAPI REST API, or Zapier, Make, and n8n.",
  },
];

export default function IntegrationsPage() {
  const helpdeskShowcase = helpdeskSlugs
    .map((slug) => connectorBySlug[slug])
    .filter(Boolean);

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name, path: "/" },
          { name: "Integrations", path: "/integrations" },
        ])}
      />
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="INTEGRATIONS"
          title="Works with the stack you already run"
          highlight="already run"
          description={`${connectorList.length} connectors across issue trackers, helpdesks, CRMs, chat, billing, and automation — plus a full OpenAPI REST surface and Remote MCP for everything else.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{
            href: "/integrations/helpdesk",
            label: "Helpdesk coexistence",
          }}
          badges={[
            `${connectorList.length} connectors`,
            "Remote MCP & approval gates",
            "Signed webhooks & OpenAPI REST",
          ]}
        />

        <section
          aria-labelledby="directory-title"
          className="container-site py-16 md:py-24"
        >
          <SectionEyebrow
            left="CONNECTOR DIRECTORY"
            right={`${connectorList.length} INTEGRATIONS`}
            accent
          />
          <div className="mt-6 max-w-2xl">
            <h2
              id="directory-title"
              className="text-display-sm md:text-display-md"
            >
              Browse every integration
            </h2>
            <p className="mt-3 text-[16px] leading-relaxed text-muted-foreground">
              Search by tool or filter by category. Every connector page lists
              supported workflows, setup steps, and how it pairs with the AI
              agent and MCP.
            </p>
          </div>
          <div className="mt-10">
            <ConnectorDirectory connectors={connectorList} />
          </div>
        </section>

        <section
          aria-labelledby="helpdesk-showcase-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="HELPDESK COEXISTENCE"
              right="KEEP YOUR STACK OR CONSOLIDATE"
            />
            <div className="mt-6 flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <h2
                  id="helpdesk-showcase-title"
                  className="text-display-sm md:text-display-md"
                >
                  Run as your full helpdesk — or connect to the one you already
                  use
                </h2>
                <p className="mt-3 text-[16px] leading-relaxed text-muted-foreground">
                  Sync customer context and feedback notes with Zendesk,
                  Intercom, Salesforce, or HubSpot today, and move channels over
                  with zero downtime whenever you are ready.
                </p>
              </div>
              <a
                href="/integrations/helpdesk"
                className="link-quiet inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-foreground"
              >
                Explore helpdesk coexistence
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {helpdeskShowcase.map((connector) => (
                <a
                  key={connector.slug}
                  href={connectorPath(connector.slug)}
                  className="group flex flex-col justify-between border border-border bg-stone-50 p-6 transition-colors hover:border-foreground/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:bg-ink-900"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="eyebrow-mono">
                        {connector.authMethod}
                      </span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
                      />
                    </div>
                    <h3 className="mt-4 text-lg font-medium text-foreground">
                      {connector.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {connector.tagline}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                    View {connector.name} connector
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="custom-mcp-title"
          className="container-site pb-16 md:pb-24"
        >
          <FrameMarked tone="signal" className="p-8 md:p-12 lg:p-14">
            <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
              <div>
                <p className="eyebrow-mono inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-block size-1.5 bg-signal"
                  />
                  EXTENSIBILITY &amp; REMOTE MCP
                </p>
                <h2
                  id="custom-mcp-title"
                  className="mt-4 text-display-sm md:text-display-md"
                >
                  Build an app or connect custom MCP
                </h2>
                <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-muted-foreground">
                  Connect up to 100 Remote MCP servers so your AI Customer Agent
                  and Copilot can look up orders, inspect account entitlements,
                  or trigger teammate-approved actions — or build directly on
                  the OpenAPI REST API, signed webhooks, and published MCP
                  server.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Button
                    size="lg"
                    className="rounded-none px-5"
                    render={<a href={connectorPath("custom-mcp")} />}
                  >
                    Connect Custom MCP
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="rounded-none px-5"
                    render={<a href="/api-reference" />}
                  >
                    Explore API reference
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="rounded-none px-5"
                    render={<a href="/docs" />}
                  >
                    Read documentation
                  </Button>
                </div>
              </div>
              <div className="border border-border bg-background p-6 font-mono text-xs leading-relaxed text-muted-foreground">
                <p className="text-foreground">
                  # Per-tool Remote MCP guardrails
                </p>
                <ul className="mt-3 space-y-2">
                  <li>
                    <span className="text-foreground">lookup</span> — read-only
                    order &amp; account checks
                  </li>
                  <li>
                    <span className="text-foreground">ask</span> — requires
                    single-use human approval token
                  </li>
                  <li>
                    <span className="text-foreground">auto_write</span> —
                    explicitly enabled low-risk mutations
                  </li>
                  <li>
                    <span className="text-foreground">disabled</span> — hidden
                    from agent tool execution
                  </li>
                </ul>
              </div>
            </div>
          </FrameMarked>
        </section>

        <PageFaqSection
          id="integrations-faq"
          title="Integration FAQs"
          description="How connectors, OAuth apps, helpdesk coexistence, and Remote MCP work."
          items={faqs}
        />

        <EditorialCta
          eyebrow="GET STARTED"
          title={`Connect your stack to ${name} in minutes`}
          description="14-day free trial, no credit card required. Unlimited teammates from Growth up and $0 unlimited BYOK AI replies."
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/demo", label: "Talk to us" }}
        />
      </main>
      <Footer />
    </>
  );
}
