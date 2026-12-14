import { brand, brandText } from "@kaneo/branding";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  MetricDotCard,
  type PageFaqItem,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { CopyButton } from "@/components/landing/copy-button";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;
const siteUrl = brand.publicUrl.replace(/\/$/, "");
const appUrl = brand.clientUrl.replace(/\/$/, "");
const envPrefix = name.toUpperCase();
const widgetPkg = brandText("@quills/widget");

export const metadata: Metadata = withSocialMetadata({
  title: "API & MCP Platform",
  description: `Build on ${name}: 960+ operation OpenAPI REST API, 22-tool MCP server over stdio and OAuth Streamable HTTP, up to 100 Remote MCP connectors per workspace, confined external apps, embeddable widget, 4 native mobile SDKs, and outgoing webhooks.`,
  alternates: { canonical: "/api-platform" },
});

const platformPillars = [
  {
    index: "[1]",
    label: "OPENAPI 3.1 REST",
    title: "960+ Operation OpenAPI REST API",
    description:
      "Every workspace capability — conversations, tickets, macros, SLAs, help center articles, status incidents, feedback boards, roadmaps, changelogs, verified releases, projects, and AI assistant configuration — is exposed over a typed, documented REST surface.",
    highlights: [
      "Expiring scoped workspace API keys via Authorization: Bearer or x-api-key",
      "PostgreSQL Row-Level Security and permission enforcement on every route",
      "Machine-readable OpenAPI schema for SDK generation and agent discovery",
    ],
    links: [
      { href: "/api-reference", label: "Interactive API Reference" },
      { href: "/openapi.json", label: "OpenAPI JSON" },
    ],
  },
  {
    index: "[2]",
    label: "PUBLISHED MCP SERVER",
    title: "22 Support & Feedback Tools Over Stdio & OAuth HTTP",
    description:
      "Connect Claude Code, Cursor, Codex, or internal AI assistants directly to your workspace using the published Model Context Protocol server over OAuth 2.0 Streamable HTTP or local stdio.",
    highlights: [
      "Read and manage feedback boards, posts, proxy votes, comments, statuses, and tags",
      "Inspect customer context, support-extracted feedback signals, and duplicate matches",
      "Draft and publish changelogs and verify releases without leaving your editor",
    ],
    links: [
      { href: "/.well-known/mcp/server-card.json", label: "MCP Server Card" },
      { href: "/cli", label: "AI Agent Onboarding" },
    ],
  },
  {
    index: "[3]",
    label: "REMOTE MCP CONNECTORS",
    title: "Up to 100 Remote MCP Servers Per Workspace",
    description:
      "Give the AI Customer Agent and Copilot governed access to your internal APIs, billing systems, CRMs, and order lookups by attaching remote MCP servers with OAuth or credential auth.",
    highlights: [
      "Per-tool execution policy: lookup, ask, auto_write, or disabled",
      "Write actions under ask emit single-use approval tokens with diff previews",
      "Scoped per Skill (Procedure) via explicit allowedTools allowlists",
    ],
    links: [
      { href: "/ai-engine", label: "See MCP in the AI Engine" },
      { href: "/integrations", label: "Browse Integrations" },
    ],
  },
  {
    index: "[4]",
    label: "EXTERNAL APP REGISTRATIONS",
    title: "Confined External Apps (APP_KEY_CONFINED)",
    description:
      "Register third-party services or internal microservices with confined external app credentials restricted exclusively to /apps/* endpoints — preventing token over-reach into broader member APIs.",
    highlights: [
      "Workspace-admin provisioned external app registrations with scoped tokens",
      "Hard route boundary enforced by middleware on /apps/* paths",
      "Revocable keys with full audit trail visibility",
    ],
    links: [
      { href: "/auth.md", label: "Authentication Spec" },
      { href: "/security", label: "Security Controls" },
    ],
  },
  {
    index: "[5]",
    label: "WIDGET & MOBILE SDKS",
    title: "Embeddable Widget (10+ Frameworks) & 4 Native Mobile SDKs",
    description:
      "Ship live chat, grounded AI Ask, Help Center, Feedback, Roadmap, Changelog, Surveys, and Screenshot Annotation inside web, desktop, and native mobile apps from one unified customer identity.",
    highlights: [
      `Web & desktop (${widgetPkg}): QuillsWidget, QuillsNextSupport, QuillsVuePlugin, quillsSupport, mountQuillsSupport, Web Components, Tauri, Electron, and sdk.js`,
      "Native mobile: quills-swift (QuillsKit, QuillsWidget, QuillsConfiguration, QuillsSupportView / .quillsSupportSheet), Android quills-kit / quills-widget (QuillsClient, QuillsSupportView), Flutter quills_support (QuillsClient, QuillsSupportView / showQuillsSupportSheet), and @quills/react-native (QuillsNativeClient, buildReactNativeWidgetHtml, rnBridgeScripts, parseBridgeMessage)",
      "HS256 JWT verified customer identity, 13 locales (incl. RTL Arabic), SHA-256 PoW anti-spam",
    ],
    links: [
      { href: "/channels/live-chat", label: "Widget & SDK Guide" },
      { href: "/docs", label: "Documentation" },
    ],
  },
  {
    index: "[6]",
    label: "WEBHOOKS & EVENTS",
    title: "Outgoing Webhooks & Real-Time Events",
    description:
      "Subscribe external automations, Slack/Teams alerts, warehouses, and billing jobs to workspace lifecycle events without polling.",
    highlights: [
      "Conversation, feedback, roadmap status, changelog, release, and status incident events",
      "Signed webhook payloads with delivery tracking and retries",
      "Pairs cleanly with Zapier, Make, n8n, or your own HTTPS endpoints",
    ],
    links: [
      { href: "/api-reference", label: "Webhook Endpoints" },
      { href: "/integrations", label: "Automation Ecosystem" },
    ],
  },
];

const codeExamples = [
  {
    id: "rest",
    label: "REST API",
    filename: "eval-gate.sh",
    language: "bash",
    code: `# Run the mandatory 6-check pre-auto guardrail eval gate before enabling auto mode
curl -X POST "${appUrl}/api/quills/\${WORKSPACE_ID}/assistant/eval-runs" \\
  -H "Authorization: Bearer \${${envPrefix}_API_KEY}" \\
  -H "Content-Type: application/json" \\
  -d '{"channel": "widget"}'`,
  },
  {
    id: "mcp",
    label: "MCP Server",
    filename: "mcp.json",
    language: "json",
    code: `{
  "mcpServers": {
    "${brand.mcpRegistryName}": {
      "type": "streamable-http",
      "url": "${appUrl}/api/mcp",
      "serverCard": "${siteUrl}/.well-known/mcp/server-card.json"
    }
  }
}`,
  },
  {
    id: "widget",
    label: "Widget (React)",
    filename: "support-widget.tsx",
    language: "tsx",
    code: `import { QuillsWidget } from "${widgetPkg}/react";

export function AppMessenger({ ssoToken }: { ssoToken?: string }) {
  return (
    <QuillsWidget
      instanceUrl="${appUrl}"
      workspace={process.env.NEXT_PUBLIC_QUILLS_WORKSPACE!}
      identity={ssoToken ? { ssoToken } : undefined}
      locale="en"
    />
  );
}`,
  },
  {
    id: "jwt",
    label: "Widget HS256 JWT",
    filename: "app/api/support/token/route.ts",
    language: "ts",
    code: `import {
  createQuillsTokenRoute,
  signQuillsIdentityToken,
} from "${widgetPkg}/next/server";

// Next.js route handler returning { token } (or 204 when signed out)
export const GET = createQuillsTokenRoute({
  secret: process.env.QUILLS_WIDGET_SECRET,
  getUser: async (request) => {
    const session = await getSession(request);
    if (!session?.user?.email) return null;
    return {
      sub: session.user.id,
      email: session.user.email,
      name: session.user.name,
    };
  },
});

// Or sign directly in any Node/Edge runtime:
// const ssoToken = await signQuillsIdentityToken(
//   { sub: user.id, email: user.email, name: user.name },
//   process.env.QUILLS_WIDGET_SECRET!,
// );`,
  },
];

const discoveryEndpoints = [
  {
    path: "/api-reference",
    type: "INTERACTIVE DOCS",
    description: "Scalar interactive explorer for all 960+ REST operations.",
  },
  {
    path: "/openapi.json",
    type: "OPENAPI 3.1",
    description:
      "Machine-readable OpenAPI specification for codegen and agents.",
  },
  {
    path: "/.well-known/mcp/server-card.json",
    type: "MCP SERVER CARD",
    description:
      "Standard MCP discovery metadata advertising 22 workspace tools.",
  },
  {
    path: "/.well-known/api-catalog",
    type: "RFC 9727 CATALOG",
    description: "Standard API catalog linkset pointing to OpenAPI and docs.",
  },
  {
    path: "/getting-started.md",
    type: "AGENT PLAYBOOK",
    description:
      "Markdown onboarding guide for Claude Code, Codex, and Cursor.",
  },
  {
    path: "/auth.md",
    type: "AUTH SPEC",
    description:
      "Bearer API keys, APP_KEY_CONFINED, MCP OAuth 2.0, and widget JWT.",
  },
];

const faqs: PageFaqItem[] = [
  {
    question: "Which plans include REST API, webhooks, and MCP access?",
    answer:
      "REST API, outgoing webhooks, and the published MCP server are included from the Growth plan ($40/mo with unlimited teammates) upward, with Remote MCP approval workflows and AI budgets unlocked on Business and Enterprise.",
  },
  {
    question:
      "How is the published MCP server different from Remote MCP Connectors?",
    answer:
      "The published MCP server lets external AI coding agents (like Claude Code, Cursor, or Codex) operate your workspace's feedback, customer context, changelogs, and releases. Remote MCP Connectors work in the opposite direction: they let the AI Customer Agent and Copilot call up to 100 of your external tools during support conversations.",
  },
  {
    question: "What does APP_KEY_CONFINED restrict?",
    answer:
      "External app registrations issue confined Bearer keys marked APP_KEY_CONFINED. API middleware restricts those keys strictly to /apps/* routes so an integration cannot accidentally invoke general member or admin endpoints.",
  },
  {
    question: "Do I need separate SDKs for React, Vue, Svelte, or Tauri?",
    answer: `No. One embeddable ${widgetPkg} package ships first-class subpath adapters for vanilla HTML/JS (sdk.js), React (QuillsWidget), Next.js (QuillsNextSupport), Vue (QuillsVuePlugin), Svelte (quillsSupport), Solid (mountQuillsSupport), Web Components, Tauri, and Electron, alongside four dedicated native mobile SDKs: quills-swift, Android quills-kit / quills-widget, Flutter quills_support, and @quills/react-native.`,
  },
  {
    question:
      "How do I prevent customers from spoofing identity in the widget?",
    answer:
      "Sign short-lived HS256 JWTs on your backend using your workspace widget signing secret and pass the token to the widget. Verified sessions merge returning contacts cleanly and reject unsigned identity claims.",
  },
  {
    question: "Where can my AI coding agent discover endpoints automatically?",
    answer:
      "Point your coding agent at /getting-started.md, /auth.md, /openapi.json, /.well-known/api-catalog, or /.well-known/mcp/server-card.json. Every endpoint is static, clean, and formatted for direct tool consumption.",
  },
];

export default function ApiPlatformPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="API & MCP PLATFORM"
          title="One platform for REST, MCP, widgets, and mobile SDKs"
          highlight="REST, MCP, widgets, and mobile SDKs"
          description={`Automate support, connect internal tools to your AI agent, embed the messenger across web and native mobile, or drive your workspace from an AI coding agent — all backed by PostgreSQL RLS and a single OpenAPI contract.`}
          primaryCta={{
            href: "/api-reference",
            label: "Explore API reference",
          }}
          secondaryCta={{ href: "/cli", label: "Set up from your AI agent" }}
          badges={[
            "960+ OpenAPI operations",
            "22 MCP tools (stdio + HTTP)",
            "Up to 100 Remote MCP connectors",
            "10+ widget & 4 mobile SDKs",
          ]}
          visual={
            <FrameMarked tone="surface" className="p-6 md:p-7">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="eyebrow-mono text-foreground">
                  PLATFORM SURFACES
                </span>
                <span className="eyebrow-mono">SHIPPED TODAY</span>
              </div>
              <dl className="mt-4 divide-y divide-border text-sm">
                {[
                  ["REST API", "960+ OpenAPI 3.1 operations"],
                  ["Published MCP Server", "22 tools · stdio & OAuth HTTP"],
                  ["Remote MCP Connectors", "Up to 100 servers / workspace"],
                  ["External Apps", "Confined APP_KEY_CONFINED tokens"],
                  ["Embeddable Widget", "10+ web & desktop frameworks"],
                  ["Native Mobile SDKs", "Swift · Kotlin · Flutter · RN"],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-4 py-3"
                  >
                    <dt className="font-medium text-foreground">{label}</dt>
                    <dd className="font-mono text-xs text-muted-foreground">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </FrameMarked>
          }
        />

        <section className="border-b border-border py-14 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="DEVELOPER SURFACE"
              right={`${name.toUpperCase()} PLATFORM`}
              accent
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricDotCard
                value="960+"
                label="OpenAPI REST operations"
                detail="Full programmatic control over inbox, AI, help center, feedback, and releases."
                fillRatio={0.95}
              />
              <MetricDotCard
                value="22"
                label="Published MCP tools"
                detail="Available over OAuth 2.0 Streamable HTTP and local stdio."
                fillRatio={0.8}
              />
              <MetricDotCard
                value="100"
                label="Remote MCP connectors"
                detail="Per workspace, with lookup, ask, auto_write, and approval policies."
                fillRatio={0.9}
              />
              <MetricDotCard
                value="14+"
                label="Web, desktop & mobile SDKs"
                detail="10+ web/desktop adapters plus native Swift, Kotlin, Flutter, and React Native."
                fillRatio={0.85}
              />
            </div>
          </div>
        </section>

        <section aria-labelledby="pillars-heading" className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="SIX INTEGRATION SURFACES"
              right="[1] THROUGH [6]"
              accent
            />
            <SectionSplitHeading
              id="pillars-heading"
              className="mt-6"
              lead="Built for engineers, internal tools,"
              accent="and autonomous coding agents"
            />

            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {platformPillars.map((pillar) => (
                <FrameMarked
                  key={pillar.index}
                  tone="default"
                  className="flex flex-col justify-between p-6 md:p-8"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                      <span className="font-mono text-sm font-medium text-foreground">
                        {pillar.index}
                      </span>
                      <span className="eyebrow-mono">{pillar.label}</span>
                    </div>
                    <h3 className="mt-5 text-xl font-medium text-foreground">
                      {pillar.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {pillar.description}
                    </p>
                    <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                      {pillar.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-2 size-1.5 shrink-0 bg-foreground/55 dark:bg-signal"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-4 border-t border-border pt-4">
                    {pillar.links.map((link) => (
                      <a
                        key={link.href}
                        href={link.href}
                        className="link-quiet inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
                      >
                        {link.label}
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="examples-heading"
          className="border-t border-border bg-stone-50 py-16 dark:bg-ink-900 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="COPYABLE CODE EXAMPLES"
              right="REST · MCP · WIDGET · JWT"
              accent
            />
            <SectionSplitHeading
              id="examples-heading"
              className="mt-6"
              lead="Start calling the platform"
              accent="in minutes"
              description="Copy ready-to-use snippets for running the guardrail eval gate, attaching the MCP server, embedding the widget, or signing HS256 verified identities."
            />

            <div className="mt-10">
              <Tabs defaultValue="rest">
                <TabsList className="flex-wrap rounded-none border border-border bg-background p-1">
                  {codeExamples.map((example) => (
                    <TabsTab
                      key={example.id}
                      value={example.id}
                      className="rounded-none px-4 font-mono text-xs"
                    >
                      {example.label}
                    </TabsTab>
                  ))}
                </TabsList>

                {codeExamples.map((example) => (
                  <TabsPanel
                    key={example.id}
                    value={example.id}
                    className="mt-4"
                  >
                    <FrameMarked tone="default" className="overflow-hidden">
                      <div className="flex items-center justify-between gap-4 border-b border-border bg-background px-4 py-3">
                        <span className="font-mono text-xs text-muted-foreground">
                          {example.filename}
                        </span>
                        <CopyButton
                          text={example.code}
                          label={`Copy ${example.label}`}
                        />
                      </div>
                      <pre className="overflow-x-auto bg-ink-950 p-5 font-mono text-[13px] leading-relaxed text-paper-100">
                        <code>{example.code}</code>
                      </pre>
                    </FrameMarked>
                  </TabsPanel>
                ))}
              </Tabs>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="discovery-heading"
          className="border-t border-border py-16 md:py-20"
        >
          <div className="container-site">
            <SectionEyebrow
              left="MACHINE-READABLE DISCOVERY"
              right="FOR DEVELOPERS & AGENTS"
            />
            <h2
              id="discovery-heading"
              className="mt-6 text-display-sm md:text-display-md"
            >
              Canonical endpoints published at the root
            </h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {discoveryEndpoints.map((endpoint) => (
                <a
                  key={endpoint.path}
                  href={endpoint.path}
                  className="group border border-border bg-background p-5 transition-colors hover:border-foreground/40"
                >
                  <p className="eyebrow-mono">{endpoint.type}</p>
                  <p className="mt-2 font-mono text-sm font-medium text-foreground group-hover:underline">
                    {endpoint.path}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {endpoint.description}
                  </p>
                </a>
              ))}
            </div>
          </div>
        </section>

        <PageFaqSection
          title="API & MCP Platform FAQs"
          description="Authentication, MCP capabilities, widget identity, and plan availability."
          items={faqs}
        />

        <EditorialCta
          eyebrow="START BUILDING"
          title="Inspect the OpenAPI spec or hand setup to your coding agent"
          description={`Every workspace ships with full OpenAPI documentation, an MCP server card, and a 10+ framework embeddable widget.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/api-reference", label: "Open API reference" }}
        />
      </main>
      <Footer />
    </>
  );
}
