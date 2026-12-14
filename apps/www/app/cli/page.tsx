import { brand, brandText } from "@kaneo/branding";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { AgentPromptBox } from "@/components/cli/agent-prompt-box";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  type PageFaqItem,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;
const cli = name.toLowerCase();
const appUrl = brand.clientUrl.replace(/\/$/, "");
const envPrefix = name.toUpperCase();
const widgetPkg = brandText("@quills/widget");

export const metadata: Metadata = withSocialMetadata({
  title: "CLI & Agent Onboarding",
  description: `Set up and operate ${name} from your terminal or AI coding agent (Claude Code, Codex, Cursor) with our shipped CLI (auth, setup --plan, docs import, widget snippet, ai skills/guidance/evals/connectors, conversations, api), 22-tool MCP server, and 960+ endpoint OpenAPI REST API.`,
  alternates: { canonical: "/cli" },
});

const cliCommandGroups = [
  {
    eyebrow: "AUTH & DIAGNOSTICS",
    title: "Sign in & verify environment health",
    commands: [
      `${cli} auth login --token <token>`,
      `${cli} auth doctor --json`,
    ],
    detail:
      "Authenticate non-interactively with a scoped workspace API key or browser device flow, then verify API reachability, workspace context, and auth state as structured JSON.",
  },
  {
    eyebrow: "ONE-COMMAND SETUP",
    title: "Dry-run plan & workspace provisioning",
    commands: [
      `${cli} setup --workspace <name> --articles-from ./docs --plan`,
      `${cli} setup --workspace <name> --articles-from ./docs --publish`,
    ],
    detail:
      "Preview every workspace, module, doc import, and widget step with --plan (zero writes), then apply cleanly in one command.",
  },
  {
    eyebrow: "DOCS & KNOWLEDGE IMPORT",
    title: "Push local Markdown to Help Center or Knowledge",
    commands: [
      `${cli} docs import ./docs --publish`,
      `${cli} docs import ./docs --target knowledge`,
    ],
    detail:
      "Sync local documentation folders directly into published Help Center articles or AI knowledge sources with --dry-run and --ndjson streaming.",
  },
  {
    eyebrow: "WIDGET EMBED SNIPPETS",
    title: "Generate ready-to-paste widget code",
    commands: [
      `${cli} widget snippet --format script`,
      `${cli} widget snippet --format react`,
      `${cli} widget snippet --format npm`,
    ],
    detail:
      "Print pre-configured HTML script tag, React component, or npm install snippets wired to your exact instance URL and workspace slug.",
  },
  {
    eyebrow: "AI CONFIGURATION & EVALS",
    title: "Manage skills, guidance, evals & MCP connectors",
    commands: [
      `${cli} ai skills list | get | upload`,
      `${cli} ai guidance list`,
      `${cli} ai evals list | run`,
      `${cli} ai connectors list`,
    ],
    detail:
      "Inspect and upload Skills/Procedures from files, audit Guidance rules and Remote MCP connectors, and run the deterministic guardrail eval gate straight from CI or your terminal.",
  },
  {
    eyebrow: "CONVERSATIONS & RAW API",
    title: "Search threads, export transcripts & call any endpoint",
    commands: [
      `${cli} conversations search --ndjson`,
      `${cli} conversations get <id> --messages --transcript --json`,
      `${cli} api /quills/{workspaceId}/...`,
    ],
    detail:
      "Search inbox conversations, pull messages or Markdown transcripts as JSON/NDJSON, or hit any of the 960+ authenticated OpenAPI endpoints directly.",
  },
];

const featureCards = [
  {
    eyebrow: "SHIPPED CLI + MCP + REST",
    title: "Operate support, docs, and AI evals straight from your terminal",
    description: `Use the shipped ${name} CLI alongside the 22-tool OAuth Streamable HTTP or local stdio MCP server (${brand.mcpRegistryName}) and 960+ operation OpenAPI REST surface. Every CLI command supports structured JSON / NDJSON output so both humans and coding agents can script onboarding, doc syncs, and eval gates deterministically.`,
    bullets: [
      "Zero secret pasting in chat: authenticate via auth login --token or shell environment variables",
      "Safe dry-run previews with setup --plan and --dry-run before any workspace write executes",
      "Deterministic guardrail eval gate (ai evals run) verifiable straight from CI or terminal output",
    ],
    links: [
      { href: "/.well-known/mcp/server-card.json", label: "MCP Server Card" },
      { href: "/api-reference", label: "Interactive API Reference" },
    ],
  },
  {
    eyebrow: "WIDGET + KNOWLEDGE IMPORT",
    title: `Embed ${widgetPkg} & import docs without leaving your editor`,
    description: `Run ${cli} widget snippet --format script|react|npm and ${cli} docs import ./docs --publish (or --target knowledge) to wire ${widgetPkg} across React, Next.js, Vue, Svelte, Solid, HTML, Tauri, or Electron and index your documentation in one session.`,
    bullets: [
      `First-class ${widgetPkg} adapters for React, Next.js, Vue, Svelte, Solid, Web Components, Tauri, Electron, and plain HTML`,
      "Native mobile SDKs: quills-swift, quills-kit / quills-widget (Android), quills_support (Flutter), and @quills/react-native",
      "Start the AI agent in draft mode and inspect QA scorecards & canary releases before promoting to 100% live",
    ],
    links: [
      { href: "/channels/live-chat", label: "Widget & Framework Adapters" },
      { href: "/getting-started.md", label: "Read getting-started.md" },
    ],
  },
];

const sessionSteps = [
  {
    step: "01",
    title: "Authenticate & run auth doctor",
    body: `Run ${cli} auth login --token <token> (or export ${envPrefix}_API_KEY in your shell) and confirm connectivity with ${cli} auth doctor --json — never paste secrets into chat.`,
  },
  {
    step: "02",
    title: "Preview workspace setup with --plan",
    body: `Run ${cli} setup --workspace <name> --articles-from ./docs --plan to preview workspace setup, doc imports, and widget configuration with zero writes before applying.`,
  },
  {
    step: "03",
    title: "Import docs & grab widget snippet",
    body: `Sync Markdown via ${cli} docs import ./docs --publish (or --target knowledge) and emit framework embeds with ${cli} widget snippet --format script|react|npm.`,
  },
  {
    step: "04",
    title: "Upload skills & run the eval gate",
    body: `Manage procedures via ${cli} ai skills upload, verify rules with ${cli} ai guidance list and ${cli} ai connectors list, and run ${cli} ai evals run before enabling auto mode.`,
  },
];

const discoverySpecs = [
  {
    href: "/getting-started.md",
    title: "/getting-started.md",
    tag: "PLAYBOOK",
    summary:
      "Step-by-step markdown onboarding instructions covering CLI, MCP, REST, and widget SDK.",
  },
  {
    href: "/auth.md",
    title: "/auth.md",
    tag: "CREDENTIALS",
    summary:
      "Bearer API keys, APP_KEY_CONFINED, MCP OAuth 2.0, and HS256 widget JWT rules.",
  },
  {
    href: "/.well-known/mcp/server-card.json",
    title: "/.well-known/mcp/server-card.json",
    tag: "MCP CARD",
    summary:
      "Discovery metadata for the 22 published support, feedback, changelog, and release tools.",
  },
  {
    href: "/api-reference",
    title: "/api-reference",
    tag: "OPENAPI",
    summary:
      "Interactive Scalar reference paired with machine-readable /openapi.json.",
  },
];

const faqs: PageFaqItem[] = [
  {
    question: "Which support and AI commands ship in the CLI today?",
    answer: `The shipped CLI includes auth login --token, auth doctor --json, setup --workspace <name> --articles-from ./docs --plan (dry-run preview and apply), docs import ./docs --publish or --target knowledge, widget snippet --format script|react|npm, ai skills list|get|upload, ai guidance list, ai evals list|run, ai connectors list, conversations search and conversations get <id> --messages --transcript --json, plus raw authenticated calls via api /quills/{workspaceId}/....`,
  },
  {
    question: "Which AI coding agents work with the CLI and MCP server?",
    answer:
      "Any terminal-capable coding agent that can run CLI commands, read markdown URLs, connect to an MCP server, and edit repository files — including Claude Code, OpenAI Codex, and Cursor.",
  },
  {
    question: "Do I need to paste my API key into the AI chat?",
    answer: `No, and our /getting-started.md and /auth.md playbooks explicitly instruct agents never to ask for secrets in chat. Run ${cli} auth login --token in your own terminal, export ${envPrefix}_API_KEY in your shell, or authorize MCP via OAuth 2.0.`,
  },
  {
    question:
      "Can my coding agent accidentally enable auto-replies in production?",
    answer: `No. Channel auto mode is protected by the mandatory pre-auto guardrail eval gate (${cli} ai evals run / POST /api/quills/{workspaceId}/assistant/eval-runs), setup --plan runs zero writes until you confirm, and new channels start safely in draft mode.`,
  },
  {
    question:
      "How do I inspect conversations or automate custom endpoints in scripts?",
    answer: `Use ${cli} conversations search --ndjson to stream matching threads and ${cli} conversations get <id> --messages --transcript --json for structured thread data, or call any of the 960+ OpenAPI endpoints directly via ${cli} api /quills/{workspaceId}/....`,
  },
];

export default function CliPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="CLI · MCP · REST · WIDGET SDK"
          title="Set up and operate support from your terminal or AI coding agent"
          highlight="terminal or AI coding agent"
          description={`Run our shipped ${name} CLI directly or hand onboarding to Claude Code, Codex, and Cursor. Authenticate, dry-run setup --plan, import docs, generate widget snippets, run guardrail evals, and query conversations — all scriptable in JSON and NDJSON.`}
          primaryCta={{ href: "#agent-prompt", label: "Copy agent prompt" }}
          secondaryCta={{
            href: "/getting-started.md",
            label: "Read getting-started.md",
          }}
          badges={[
            "Shipped CLI (JSON & NDJSON)",
            "Claude Code · Codex · Cursor",
            "Dry-run setup --plan",
            "MCP + 960+ OpenAPI endpoints",
          ]}
          visual={
            <FrameMarked tone="default" className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-border bg-stone-50 px-4 py-2.5 dark:bg-ink-900">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="size-2 border border-border" />
                  <span className="size-2 border border-border" />
                  <span className="size-2 bg-signal" />
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {cli} · cli + agent session
                </span>
              </div>
              <pre className="max-w-full overflow-x-auto bg-ink-950 p-5 font-mono text-[12.5px] leading-relaxed text-paper-100">
                <code>{`$ ${cli} auth doctor --json
{"ok":true,"apiUrl":"${appUrl}","workspaceId":"ws_acme","checks":[
  {"name":"server","ok":true,"detail":"responded in 42 ms"},
  {"name":"auth","ok":true,"detail":"via --token"},
  {"name":"quillsContext","ok":true,"detail":"Acme (acme)"}]}

$ ${cli} setup --workspace acme --articles-from ./docs --plan
[plan]   workspace: acme (existing)
[plan]   docs: 18 markdown files ready to import
[plan]   widget: enable embeddable support launcher (0 writes made)

$ ${cli} docs import ./docs --publish
[docs]   18 articles imported & published

$ ${cli} widget snippet --format react
import { QuillsWidget } from "${widgetPkg}/react";

$ ${cli} ai evals run --channel widget
[eval]   6/6 deterministic guardrail checks PASS (grounding 1.0 · decline 1.0)`}</code>
              </pre>
            </FrameMarked>
          }
        />

        <section
          id="agent-prompt"
          aria-labelledby="prompt-heading"
          className="scroll-mt-24 border-b border-border py-16 md:py-20"
        >
          <div className="container-site">
            <SectionEyebrow
              left="ONE-CLICK PROMPT"
              right="CLAUDE CODE · CODEX · CURSOR"
              accent
            />
            <SectionSplitHeading
              id="prompt-heading"
              className="mt-6"
              lead="Copy one prompt and let"
              accent="your coding agent drive the CLI & SDK"
              description={`Every prompt points directly to our live /getting-started.md and /auth.md playbooks so your agent uses shipped CLI subcommands, current package adapters, and strict credential safety rules.`}
            />
            <AgentPromptBox className="mt-10" />
          </div>
        </section>

        <section
          aria-labelledby="commands-heading"
          className="border-b border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="SHIPPED CLI COMMANDS"
              right="JSON · NDJSON · DRY-RUN"
              accent
            />
            <SectionSplitHeading
              id="commands-heading"
              className="mt-6"
              lead="Every support, docs, widget, and AI workflow"
              accent="available as a first-class CLI command"
              description={`Built for interactive terminal work and headless automation alike — every command emits clean JSON or NDJSON when piped or passed --json / --ndjson.`}
            />

            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {cliCommandGroups.map((group) => (
                <FrameMarked
                  key={group.title}
                  tone="surface"
                  className="flex flex-col justify-between p-6"
                >
                  <div className="min-w-0">
                    <p className="eyebrow-mono">{group.eyebrow}</p>
                    <h3 className="mt-3 text-lg font-medium text-foreground">
                      {group.title}
                    </h3>
                    <div className="mt-4 max-w-full space-y-1.5 overflow-x-auto border border-border bg-ink-950 p-3.5 font-mono text-[11.5px] leading-relaxed text-paper-100">
                      {group.commands.map((cmd) => (
                        <div key={cmd} className="whitespace-nowrap">
                          <span className="mr-1.5 select-none text-signal">
                            $
                          </span>
                          {cmd}
                        </div>
                      ))}
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                      {group.detail}
                    </p>
                  </div>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="features-heading" className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="WHAT YOUR AGENT CAN SHIP TODAY"
              right="CLI · MCP · REST · WIDGET"
              accent
            />
            <h2
              id="features-heading"
              className="mt-6 text-display-sm md:text-display-lg"
            >
              Built on shipped CLI commands and APIs
            </h2>

            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              {featureCards.map((card) => (
                <FrameMarked
                  key={card.title}
                  tone="surface"
                  className="flex flex-col justify-between p-6 md:p-8"
                >
                  <div className="min-w-0">
                    <p className="eyebrow-mono">{card.eyebrow}</p>
                    <h3 className="mt-3 text-xl font-medium text-foreground">
                      {card.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {card.description}
                    </p>
                    <ul className="mt-5 space-y-2.5 text-sm text-muted-foreground">
                      {card.bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-2 size-1.5 shrink-0 bg-foreground/60 dark:bg-signal"
                          />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-4 border-t border-border pt-4">
                    {card.links.map((link) => (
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
          aria-labelledby="steps-heading"
          className="border-t border-border bg-stone-50 py-16 dark:bg-ink-900 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow left="WORKFLOW" right="4 SAFE STEPS" accent />
            <h2
              id="steps-heading"
              className="mt-6 text-display-sm md:text-display-md"
            >
              From blank repo to verified draft-mode support
            </h2>
            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {sessionSteps.map((item) => (
                <div
                  key={item.step}
                  className="border border-border bg-background p-6"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-3 text-base font-medium text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {discoverySpecs.map((spec) => (
                <a
                  key={spec.href}
                  href={spec.href}
                  className="group min-w-0 border border-border bg-background p-5 transition-colors hover:border-foreground/40"
                >
                  <p className="eyebrow-mono">{spec.tag}</p>
                  <p className="mt-2 break-all font-mono text-xs font-medium text-foreground group-hover:underline">
                    {spec.title}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {spec.summary}
                  </p>
                </a>
              ))}
            </div>
          </div>
        </section>

        <PageFaqSection
          title="CLI & Agent Onboarding FAQs"
          description="What ships today for the terminal CLI, Claude Code, Codex, Cursor, and MCP clients."
          items={faqs}
        />

        <EditorialCta
          eyebrow="READY TO CONNECT"
          title="Create your workspace and run setup --plan in minutes"
          description="Start a 14-day free trial, authenticate the CLI or OAuth MCP session, and wire support, docs, and evals from your terminal."
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{
            href: "/api-platform",
            label: "Explore API Platform",
          }}
        />
      </main>
      <Footer />
    </>
  );
}
