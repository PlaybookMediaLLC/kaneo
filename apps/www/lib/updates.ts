import { brand } from "@kaneo/branding";

const name = brand.name;

export type UpdateCategory =
  | "AI Agent"
  | "Inbox"
  | "Feedback"
  | "Portal"
  | "API & MCP"
  | "Mobile SDKs";

export type UpdateSection = {
  heading: string;
  body: string;
  bullets?: string[];
};

export type ProductUpdate = {
  slug: string;
  title: string;
  category: UpdateCategory;
  date: string;
  displayDate: string;
  summary: string;
  highlights: string[];
  sections: UpdateSection[];
  relatedLinks: { label: string; href: string }[];
};

export const updateCategories: UpdateCategory[] = [
  "AI Agent",
  "Inbox",
  "Feedback",
  "Portal",
  "API & MCP",
  "Mobile SDKs",
];

export const productUpdates: ProductUpdate[] = [
  {
    slug: "grounded-ai-customer-agent-and-citation-guards",
    title: "Grounded AI Customer Agent & Citation Guards",
    category: "AI Agent",
    date: "2026-12-08",
    displayDate: "December 8, 2026",
    summary:
      "Hard pre-LLM retrieval gating, post-LLM citation enforcement, confidence thresholds, and quote-only decline policies guarantee no uncited AI answer reaches a customer.",
    highlights: [
      "Hard retrieval gate blocks LLM calls when zero qualifying sources meet relevance floor",
      "Post-LLM citation guard verifies every cited source ID against retrieved records",
      "Pre-seeded quote-only and always-handoff decline topics for pricing, refunds, privacy, and contracts",
      "Explicit human-request short-circuiting with structured private summary handoff notes",
    ],
    sections: [
      {
        heading: "Why prompt instructions are never enough",
        body: `Asking an LLM to "only answer from documentation" fails silently on ambiguous edge cases. ${name} enforces deterministic code checks both before and after model generation: if hybrid retrieval returns zero qualifying sources above the relevance floor, the agent hands off immediately without invoking the LLM.`,
      },
      {
        heading: "Verified citations and verbatim quotes on restricted topics",
        body: `After the model produces a structured output, the citation guard confirms that every referenced source ID belongs to the retrieved set and that confidence clears the configured threshold. On quote-only restricted topics (such as pricing, refunds, security policies, or contract terms), the guard checks that the quoted excerpt appears verbatim in a cited source — otherwise it escalates cleanly to a teammate.`,
        bullets: [
          "Default decline topics seeded for pricing, refunds, policies, and contract terms",
          "Always-handoff rules take precedence when multiple policies match a turn",
          "Runaway reply protection caps consecutive automated turns per hour",
        ],
      },
    ],
    relatedLinks: [
      {
        label: "AI engineering research: hard retrieval gates",
        href: "/research/hard-retrieval-gates-over-prompt-hopes",
      },
      {
        label: "AI engineering research: citation guards",
        href: "/research/citation-guards-and-quote-only-decline-policies",
      },
      { label: "AI assistant overview", href: "/product/ai" },
    ],
  },
  {
    slug: "mandatory-pre-auto-guardrail-eval-gate",
    title: "Mandatory Pre-Auto Guardrail Eval Gate & Live Eval Harness",
    category: "AI Agent",
    date: "2026-12-02",
    displayDate: "December 2, 2026",
    summary:
      "Channels now progress safely from off to draft to auto — requiring a passing deterministic guardrail evaluation run before autonomous customer replies unlock.",
    highlights: [
      "Deterministic guardrail replay runs against live workspace decline topics and thresholds",
      "Per-channel off, draft, and auto modes with isolated draft reply queues",
      "14-suite live AI evaluation harness covering grounding, safety, copilot, teach loop, and duplicates",
      "Zero-tolerance safety checks prevent internal snippets or prompt injections from leaking",
    ],
    sections: [
      {
        heading: "Testing AI policy changes before customers see them",
        body: `Launching an AI agent straight into autonomous replies creates avoidable brand risk. Every channel in ${name} starts in draft mode so teammates review grounded replies alongside cited sources inside the inbox.`,
      },
      {
        heading: "Deterministic gate before toggling auto",
        body: `Enabling auto mode requires passing a recorded workspace guardrail evaluation run. The gate replays edge cases — missing sources, explicit human requests, low-confidence answers, and restricted topics — against the workspace's active rules and blocks promotion if any safety check fails.`,
        bullets: [
          "Evaluates customer agent, copilot, teach loop, duplicates, signals, tags, and summaries",
          "Supports comparing candidate BYOK or OpenRouter models on real accuracy and safety bars",
          "Instant channel rollback back to draft or off at any time",
        ],
      },
    ],
    relatedLinks: [
      {
        label: "Research: deterministic eval gates before auto mode",
        href: "/research/deterministic-eval-gates-before-auto-mode",
      },
      {
        label: "Blueprint: eval-driven rollout",
        href: "/blueprint/launching/eval-driven-rollout",
      },
    ],
  },
  {
    slug: "named-skills-and-remote-mcp-connectors",
    title: "Named Skills, Remote MCP Connectors & Pending Action Approvals",
    category: "API & MCP",
    date: "2026-11-26",
    displayDate: "November 26, 2026",
    summary:
      "Author up to 100 scoped procedures, connect remote MCP servers with OAuth or API credentials, and govern state-changing write actions with single-use approval tokens.",
    highlights: [
      "Up to 100 named skills per workspace with explicit when-to-use triggers and allowed tool scopes",
      "Up to 100 remote MCP connectors with per-tool lookup, ask, auto_write, or disabled policies",
      "Pending action approvals store preview diffs, expiration windows, and hashed single-use tokens",
      "Row-locked execution guarantees rejected, expired, or decided actions never run twice",
    ],
    sections: [
      {
        heading: "Modular procedures instead of sprawling prompts",
        body: `Named skills let support leaders encode repeatable procedures — billing lookups, access resets, bug triage — with explicit triggers and constrained tool lists so the agent only sees the tools required for the active workflow.`,
      },
      {
        heading: "Human-in-the-loop safety for MCP write tools",
        body: `Connecting external systems via remote MCP unlocks real-time customer context without handing the model unchecked production write keys. Write tools configured with the ask policy pause and create a pending action with a structured diff preview and single-use approval token. Only an authorized teammate can approve execution.`,
        bullets: [
          "Read-only lookup tools resolve account questions immediately",
          "Approved connector calls execute asynchronously via background worker once",
          "Full tool call telemetry tracks execution success, latency, and human denial rates",
        ],
      },
    ],
    relatedLinks: [
      {
        label: "Research: single-use approval tokens for MCP writes",
        href: "/research/single-use-approval-tokens-for-mcp-write-tools",
      },
      {
        label: "Blueprint: MCP and action approvals",
        href: "/blueprint/launching/mcp-and-action-approvals",
      },
      { label: "Integrations directory", href: "/integrations" },
    ],
  },
  {
    slug: "connected-gmail-m365-and-imap-mailboxes",
    title: "Two-Way Connected Mailboxes: Gmail, Microsoft 365 & IMAP/SMTP",
    category: "Inbox",
    date: "2026-11-18",
    displayDate: "November 18, 2026",
    summary:
      "Connect shared or personal Gmail, Microsoft 365, and IMAP/SMTP mailboxes alongside inbound MIME forwarding and custom DKIM sending domains.",
    highlights: [
      "Two-way sync for Gmail, Microsoft 365, and standard IMAP/SMTP mailboxes",
      "Inbound MIME parser strips quoted reply chains and preserves inline attachments",
      "Custom DKIM sending domains verify outbound deliverability under your own domain",
      "Automatic sync health monitoring alerts teammates immediately if OAuth tokens expire",
    ],
    sections: [
      {
        heading: "One queue across chat, email, portal, and GitHub",
        body: `Teams no longer need to choose between email forwarding hacks and native mailbox sync. Connect Google Workspace, Microsoft 365, or any IMAP/SMTP server directly so inbound customer emails thread cleanly into the shared inbox with full SLA tracking and live collision protection.`,
      },
      {
        heading: "Deliverability and clean threading built in",
        body: `Outbound replies authenticate with custom DKIM sending domains while inbound MIME processing verifies SPF/DKIM headers, strips nested quoted history, and preserves inline images so conversations stay crisp for both teammates and the AI agent.`,
      },
    ],
    relatedLinks: [
      { label: "Shared inbox overview", href: "/product/inbox" },
      {
        label: "Customer Zero deployment architecture",
        href: "/customers/customer-zero",
      },
    ],
  },
  {
    slug: "native-mobile-sdks-swift-android-flutter-react-native",
    title: "Native Mobile SDKs for Swift, Android, Flutter & React Native",
    category: "Mobile SDKs",
    date: "2026-11-10",
    displayDate: "November 10, 2026",
    summary:
      "Embed native support chat, help center search, feedback voting, roadmap, and changelog inside iOS, Android, Flutter, and React Native apps alongside 10+ web framework packages.",
    highlights: [
      "Four native mobile packages: Swift (iOS), Kotlin (Android), Flutter, and React Native",
      "Web messenger packages for vanilla JS, React, Next.js, Vue, Svelte, Solid, Web Components, Tauri, and Electron",
      "HS256 JWT verified user identity across web and mobile embeds",
      "13 built-in interface locales including right-to-left Arabic support",
    ],
    sections: [
      {
        heading: "Native support inside mobile products",
        body: `Mobile users should never be kicked out to a slow browser form to report a bug or check an article. Our native Swift, Android, Flutter, and React Native SDKs embed support conversations, help center search, feedback boards, and release updates directly inside your app shell.`,
      },
      {
        heading: "Consistent security and localization everywhere",
        body: `All web and mobile SDKs share verified HS256 JWT identity so logged-in customers never re-enter their email, plus proof-of-work anti-spam checks for anonymous visitors and 13 localized UI bundles.`,
      },
    ],
    relatedLinks: [
      { label: "Messenger widget overview", href: "/product/widget" },
      {
        label: "Developer tools reference architecture",
        href: "/customers/developer-tools-github",
      },
    ],
  },
  {
    slug: "multi-brand-portals-and-custom-domains",
    title: "Multi-Brand Portals, Custom Domains & White-Label Controls",
    category: "Portal",
    date: "2026-11-02",
    displayDate: "November 2, 2026",
    summary:
      "Operate brand-specific help centers, feedback boards, public roadmaps, changelogs, and status pages on verified custom hostnames with zero platform branding on Growth+.",
    highlights: [
      "Multiple brands supported in one workspace on Business and Enterprise plans",
      "Verified custom domains for Help Center, Feedback, Roadmap, Changelog, and Status",
      "Per-brand DKIM sending domains and custom widget themes",
      "PostgreSQL Row-Level Security guarantees strict isolation across independent workspaces",
    ],
    sections: [
      {
        heading: "Built for multi-product companies and client agencies",
        body: `Companies running multiple product lines — and agencies supporting independent clients — need separate customer-facing identities without multiplying admin overhead. Multi-brand configuration gives each brand its own domain, visual styling, and sending identity while keeping support workflows unified.`,
      },
      {
        heading: "Hard tenant isolation when serving separate clients",
        body: `When separate legal entities require strict data segregation, dedicated workspaces enforce tenant boundaries directly inside PostgreSQL via Row-Level Security so articles, conversations, and embeddings never cross workspace lines.`,
      },
    ],
    relatedLinks: [
      {
        label: "Multi-brand agency reference architecture",
        href: "/customers/multi-brand-agency",
      },
      {
        label: "Blueprint: multi-brand operations",
        href: "/blueprint/scaling/multi-brand-operations",
      },
    ],
  },
  {
    slug: "verified-releases-and-automated-requester-notifications",
    title: "Verified Releases & Automated Requester Notifications",
    category: "Feedback",
    date: "2026-10-22",
    displayDate: "October 22, 2026",
    summary:
      "Link support conversations, deduplicated feedback votes, and engineering project tasks to changelog releases so every customer who asked hears automatically when it ships.",
    highlights: [
      "Autopilot extracts implicit feature requests and bug reports from support threads",
      "Embedding-backed duplicate suggestions merge redundant posts while preserving unique voter counts",
      "Changelog AI drafts release notes directly from linked shipped posts and tasks",
      "Publishing a release notifies every attached customer automatically",
    ],
    sections: [
      {
        heading: "No more closed tickets disappearing into a void",
        body: `Most teams promise to "let you know when this ships" and never have time to follow up. Because ${name} links conversations, feedback posts, roadmap stages, project tasks, and changelog entries in one schema, closing the loop becomes automatic.`,
      },
      {
        heading: "From customer conversation to public release",
        body: `When a teammate links a support conversation to a feedback request — or approves an Autopilot suggestion — that customer stays attached through roadmap planning and engineering delivery. The moment the release publishes, every requester receives a tailored update.`,
      },
    ],
    relatedLinks: [
      { label: "Feedback boards overview", href: "/product/feedback" },
      {
        label: "Roadmap & changelog overview",
        href: "/product/roadmap-changelog",
      },
      {
        label: "Blueprint: closing the feedback loop",
        href: "/blueprint/scaling/closing-the-feedback-loop",
      },
    ],
  },
  {
    slug: "interactive-openapi-reference-and-mcp-server",
    title:
      "Interactive OpenAPI Reference (960+ Operations) & Published MCP Server",
    category: "API & MCP",
    date: "2026-10-14",
    displayDate: "October 14, 2026",
    summary:
      "Explore the entire REST API interactively via Scalar OpenAPI docs and operate workspaces directly from coding agents using our published MCP server and machine-readable onboarding endpoints.",
    highlights: [
      "960+ documented OpenAPI REST operations with interactive request explorer",
      "Published MCP server exposing 22+ structured workspace tools over stdio and OAuth HTTP",
      "Machine-readable agent discovery via /llms.txt, /getting-started.md, /auth.md, and server card",
      "Expiring, permission-scoped API keys with immutable audit logging",
    ],
    sections: [
      {
        heading: "API-first support and feedback automation",
        body: `Every workspace capability — from conversations, macros, and SLAs to skills, decline topics, eval runs, help center articles, and changelog releases — is exposed over a consistent, Zod-validated OpenAPI surface.`,
      },
      {
        heading: "Ready for AI coding agents",
        body: `Engineering teams can connect Claude Code, Codex, or Cursor directly to the published MCP server or fetch our structured Markdown onboarding playbooks to automate documentation imports, widget integration, and workspace administration.`,
      },
    ],
    relatedLinks: [
      { label: "Interactive API reference", href: "/api-reference" },
      { label: "Facts for AI agents", href: "/ai-instructions" },
      { label: "Documentation", href: "/docs" },
    ],
  },
];

export function getProductUpdate(slug: string): ProductUpdate | undefined {
  return productUpdates.find((item) => item.slug === slug);
}

export function getRelatedUpdates(slug: string): ProductUpdate[] {
  return productUpdates.filter((item) => item.slug !== slug).slice(0, 3);
}
