import { brand } from "@kaneo/branding";
import type { PageFaqItem } from "@/components/editorial";

const name = brand.name;

export type CustomerUseCase =
  | "Customer Zero"
  | "SaaS Support"
  | "Multi-Brand Agencies"
  | "Developer Tools";

export type CustomerSegment =
  | "Internal Operations"
  | "B2B SaaS"
  | "Agencies & Studios"
  | "Developer Platforms";

export type CustomerMetric = {
  value: string;
  label: string;
  detail: string;
  fillRatio: number;
};

export type RolloutPhase = {
  phase: string;
  window: string;
  title: string;
  summary: string;
  deliverables: string[];
};

export type CustomerArchitectureNote = {
  heading: string;
  body: string;
};

export type CustomerStory = {
  slug: string;
  badge: "Customer Zero" | "Reference Architecture";
  title: string;
  shortTitle: string;
  useCase: CustomerUseCase;
  segment: CustomerSegment;
  teamProfile: string;
  summary: string;
  eyebrow: string;
  highlightPhrase: string;
  stackReplaced: string[];
  channelsEnabled: string[];
  guardrailMode: string;
  metrics: [CustomerMetric, CustomerMetric, CustomerMetric];
  problemStatement: string;
  architectureOverview: string;
  workflowNotes: CustomerArchitectureNote[];
  rollout: RolloutPhase[];
  honestDisclosure: string;
  faqs: PageFaqItem[];
};

export const customerUseCases: CustomerUseCase[] = [
  "Customer Zero",
  "SaaS Support",
  "Multi-Brand Agencies",
  "Developer Tools",
];

export const customerSegments: CustomerSegment[] = [
  "Internal Operations",
  "B2B SaaS",
  "Agencies & Studios",
  "Developer Platforms",
];

export const customerStories: CustomerStory[] = [
  {
    slug: "customer-zero",
    badge: "Customer Zero",
    title:
      "Customer Zero: Running support, feedback, and engineering in one workspace",
    shortTitle: "Customer Zero internal deployment",
    useCase: "Customer Zero",
    segment: "Internal Operations",
    teamProfile: "Product & engineering team building the platform itself",
    summary: `How our own team runs ${name} on ${name} — routing widget chat, email, GitHub issues, feedback boards, and engineering delivery through one PostgreSQL-isolated workspace.`,
    eyebrow: "CUSTOMER ZERO · INTERNAL ARCHITECTURE",
    highlightPhrase: "one workspace",
    stackReplaced: [
      "Separate helpdesk inbox",
      "Standalone feedback voting portal",
      "Manual changelog emails",
      "Disconnected bug tracker",
    ],
    channelsEnabled: [
      "Web Messenger Widget",
      "Connected Email Mailbox",
      "Public Customer Portal",
      "GitHub Issues Inbox",
      "Slack Q&A Agent",
    ],
    guardrailMode: "Draft-first rollout with mandatory pre-auto eval gate",
    metrics: [
      {
        value: "1",
        label: "Workspace for support + engineering",
        detail:
          "Conversations, feedback votes, roadmap items, and engineering tasks share a single data model with zero CSV exports.",
        fillRatio: 1,
      },
      {
        value: "14",
        label: "Live AI evaluation suites",
        detail:
          "Customer agent, copilot, teach loop, duplicates, signals, and safety policies verified on disposable databases.",
        fillRatio: 0.85,
      },
      {
        value: "0",
        label: "Uncited AI replies shipped",
        detail:
          "Hard retrieval gate and post-LLM citation guard force a clean human handoff whenever grounding is missing.",
        fillRatio: 1,
      },
    ],
    problemStatement: `When support lives in one tool, feature voting in another, and engineering boards in a third, every customer conversation requires manual copy-pasting. Bug reports lose their requester trail, support engineers answer the same questions repeatedly, and customers never hear back when a fix actually ships.`,
    architectureOverview: `We operate ${name} as our primary production workspace. Incoming web widget chats, support emails, and GitHub issues enter a unified queue with live collision detection. The AI customer agent answers routine documentation questions strictly from published help center articles and verified snippets, while Autopilot detects feature requests in closed threads and links them to existing feedback posts.`,
    workflowNotes: [
      {
        heading: "Zero-friction escalation from AI to engineering",
        body: `When the AI agent encounters an ungrounded question, a restricted policy topic, or a customer asking for a human, it stops immediately and writes a structured private summary note in the thread. Teammates see the retrieved sources and context without asking the customer to repeat themselves.`,
      },
      {
        heading: "Direct link from inbox threads to project boards",
        body: `Bugs reported in chat or GitHub issues convert into tracked project tasks while preserving the original conversation link and requester list. Status transitions flow cleanly from engineering progress to the public roadmap.`,
      },
      {
        heading: "Verified releases close the loop automatically",
        body: `When a changelog release ships, linked feedback posts transition to shipped and every requester attached to those conversations or votes receives an automated update — eliminating manual spreadsheet follow-ups.`,
      },
    ],
    rollout: [
      {
        phase: "Phase 01",
        window: "Week 1",
        title: "Consolidate channels and publish public knowledge",
        summary:
          "Connect the support mailbox, embed the web messenger widget, wire GitHub issues, and publish core help center collections.",
        deliverables: [
          "Connected two-way email with custom DKIM sending domain",
          "Help center structured with public vs. team-only audience separation",
          "Messenger widget embedded with HS256 JWT verified customer identity",
        ],
      },
      {
        phase: "Phase 02",
        window: "Week 2",
        title: "Enable AI in draft mode and tune decline topics",
        summary:
          "Run the customer agent in isolated draft mode while configuring quote-only and always-handoff rules for pricing, refunds, and contracts.",
        deliverables: [
          "Default decline topics calibrated for pricing, billing, and legal terms",
          "Teammates review AI draft replies directly inside the inbox",
          "Teach loop harvests unanswered questions into reusable snippets",
        ],
      },
      {
        phase: "Phase 03",
        window: "Week 3",
        title: "Pass deterministic guardrail evals and link feedback",
        summary:
          "Run the mandatory pre-auto evaluation gate, enable automatic replies on verified channels, and activate Autopilot feedback signals.",
        deliverables: [
          "Deterministic policy replay gate verified before enabling auto mode",
          "Feedback boards linked to roadmap stages and project boards",
          "Automated requester notifications live on published changelog releases",
        ],
      },
    ],
    honestDisclosure: `This is our own internal Customer Zero architecture at PlaybookMedia LLC — not a fabricated third-party testimonial. Every architectural mechanism described here maps directly to shipped code in ${name}.`,
    faqs: [
      {
        question: `Does your team actually run ${name} in production?`,
        answer: `Yes. This page documents our internal Customer Zero setup — using the same inbox, AI guardrails, feedback boards, roadmap, changelog, and project boards shipped to every customer workspace.`,
      },
      {
        question:
          "Why are these labeled Customer Zero and Reference Architectures?",
        answer: `We do not invent fake third-party logos, fabricated customer quotes, or synthetic ROI claims. Each entry documents a real, verifiable deployment blueprint backed by shipped capabilities.`,
      },
      {
        question: "Can our team replicate this exact setup on a standard plan?",
        answer: `Yes. Every feature in the Customer Zero blueprint — unified inbox, grounded AI agent, feedback boards, roadmap, changelog, project boards, and GitHub integration — is included in standard cloud plans starting with a 14-day free trial.`,
      },
    ],
  },
  {
    slug: "b2b-saas-support",
    badge: "Reference Architecture",
    title: "Reference Architecture: B2B SaaS Support + Product Feedback Loop",
    shortTitle: "B2B SaaS support & feedback loop",
    useCase: "SaaS Support",
    segment: "B2B SaaS",
    teamProfile: "10–150 person B2B SaaS product & customer support team",
    summary: `A complete blueprint for B2B SaaS teams replacing separate helpdesk, AI chatbot, and feedback tools with flat-priced support, BYOK AI, and automated customer loop closure.`,
    eyebrow: "REFERENCE ARCHITECTURE · B2B SAAS",
    highlightPhrase: "Product Feedback Loop",
    stackReplaced: [
      "Per-seat helpdesk + $0.99/outcome AI add-on",
      "Standalone feature-voting tool",
      "Manual Intercom/Zendesk-to-Linear triage",
    ],
    channelsEnabled: [
      "In-App Web Messenger Widget",
      "Connected Gmail / Microsoft 365 Support Mailbox",
      "Custom-Domain Customer Portal",
      "Slack Internal Q&A Agent",
    ],
    guardrailMode: "Per-channel draft → auto progression + Remote MCP lookups",
    metrics: [
      {
        value: "$0",
        label: "Per-seat tax from Growth up",
        detail:
          "Engineers, product managers, and account owners join the workspace without inflating seat bills.",
        fillRatio: 1,
      },
      {
        value: "100%",
        label: "Request traceability",
        detail:
          "Every chat or email request links directly to a feedback post, vote tally, and shipping changelog release.",
        fillRatio: 0.9,
      },
      {
        value: "BYOK",
        label: "Unlimited uncounted AI replies",
        detail:
          "Connect your own OpenAI, Anthropic, or OpenRouter key to eliminate per-outcome AI pricing surprises.",
        fillRatio: 0.95,
      },
    ],
    problemStatement: `Growing B2B SaaS teams hit two walls simultaneously: per-seat helpdesk licenses discourage engineers and PMs from reading customer tickets, while $0.99-per-outcome AI fees punish deflection success. Worse, high-value expansion requests stay buried inside closed chat transcripts instead of informing roadmap prioritization.`,
    architectureOverview: `In this reference architecture, the entire company shares one ${name} workspace on Growth or Business. The embedded widget verifies logged-in users with HS256 JWT tokens so the AI agent and teammates immediately see account context. Named skills handle routine billing and workspace-access procedures via read-only remote MCP connectors, while sensitive write operations require single-use human approval tokens.`,
    workflowNotes: [
      {
        heading: "Audience-scoped retrieval protects internal playbooks",
        body: `Public help center articles and customer snippets power the customer-facing widget, while internal runbooks and team-only snippets remain strictly restricted to the teammate Copilot via database-enforced audience ceilings.`,
      },
      {
        heading: "Autopilot extracts product demand from support queues",
        body: `As support conversations resolve, Autopilot identifies implicit feature requests and bug reports, checks embeddings for duplicates, and proposes linking the customer's vote to the canonical feedback post.`,
      },
      {
        heading: "Predictable economics with spend caps and BYOK",
        body: `Finance teams configure daily and monthly AI spend limits with degraded-model fallback, or plug in a workspace-owned provider key so high-volume onboarding spikes never trigger unexpected overage bills.`,
      },
    ],
    rollout: [
      {
        phase: "Phase 01",
        window: "Days 1–5",
        title: "Import historical help center and connect mailboxes",
        summary:
          "Migrate existing articles from Zendesk or Intercom, verify custom portal DNS, and connect Gmail or Microsoft 365.",
        deliverables: [
          "Help center and feedback history imported cleanly",
          "Custom domain active for Help Center, Feedback, Roadmap, and Status",
          "Team invited with workspace RBAC roles (zero extra seat cost on Growth+)",
        ],
      },
      {
        phase: "Phase 02",
        window: "Days 6–12",
        title: "Configure skills, remote MCP lookups, and draft mode",
        summary:
          "Author natural-language skills for top ticket categories and wire read-only MCP connectors to billing or CRM systems.",
        deliverables: [
          "Named skills configured with strict when-to-use triggers",
          "Read-only account lookup via Remote MCP; write actions set to require approval",
          "Draft mode enabled on web chat and email for teammate QA",
        ],
      },
      {
        phase: "Phase 03",
        window: "Days 13–21",
        title: "Clear eval gate and automate release notifications",
        summary:
          "Pass deterministic policy replay evals to unlock auto mode, turn on SLA rules and macros, and ship your first linked changelog release.",
        deliverables: [
          "Pre-auto eval gate passed with zero safety violations",
          "Macros, SLAs, and DAG workflow routing active for escalated queues",
          "First changelog release notifies every linked requester automatically",
        ],
      },
    ],
    honestDisclosure: `This is a Reference Architecture designed from shipped ${name} capabilities for B2B SaaS teams. All pricing figures, guardrail behaviors, and channel capabilities reflect current production code without fabricated customer quotes.`,
    faqs: [
      {
        question:
          "Can we keep using Linear or Jira for engineering while running this architecture?",
        answer: `Yes. ${name} includes native project boards if you want everything in one tool, and also integrates cleanly with Linear, Jira, GitHub, and GitLab so support threads stay linked to external issues.`,
      },
      {
        question: "How does verified identity work for logged-in SaaS users?",
        answer: `Your backend signs an HS256 JWT for the authenticated user and passes it to the web widget or native mobile SDK. ${name} verifies the signature before attaching conversation history and account context.`,
      },
      {
        question:
          "What happens if an AI reply needs to modify a subscription or account?",
        answer: `Any write tool configured with an approval policy creates a pending action with a structured diff preview and a single-use approval token. Nothing executes until an authorized teammate approves it.`,
      },
    ],
  },
  {
    slug: "multi-brand-agency",
    badge: "Reference Architecture",
    title:
      "Reference Architecture: Multi-Brand Client Portals with Isolated Workspaces",
    shortTitle: "Multi-brand portals & agency workspaces",
    useCase: "Multi-Brand Agencies",
    segment: "Agencies & Studios",
    teamProfile:
      "Digital agencies, product studios, and multi-product companies",
    summary: `How multi-brand companies and client-service agencies run isolated help centers, custom domains, status pages, and PostgreSQL RLS-scoped queues from one operational model.`,
    eyebrow: "REFERENCE ARCHITECTURE · MULTI-BRAND",
    highlightPhrase: "Isolated Workspaces",
    stackReplaced: [
      "Fragmented client email aliases",
      "Separate help centers per product line",
      "Unstructured Slack client channels",
    ],
    channelsEnabled: [
      "Brand-Scoped Custom Domains",
      "Multi-Brand Sending Domains (DKIM)",
      "Embeddable Web & Mobile Widgets per Brand",
      "Status Pages per Product Line",
    ],
    guardrailMode:
      "Per-workspace RLS isolation + brand-scoped knowledge sources",
    metrics: [
      {
        value: "RLS",
        label: "PostgreSQL tenant isolation",
        detail:
          "Row-Level Security enforces hard workspace boundaries in the database so client data never crosses scopes.",
        fillRatio: 1,
      },
      {
        value: "1:1",
        label: "Custom domain per brand",
        detail:
          "Each brand or client portal operates on its own verified hostname and DKIM sending domain.",
        fillRatio: 0.9,
      },
      {
        value: "0",
        label: "Brand badge leak on Growth+",
        detail:
          "White-label portals, widgets, and outgoing emails ship cleanly under each brand's own visual identity.",
        fillRatio: 1,
      },
    ],
    problemStatement: `Agencies and multi-product operators struggle to keep client communications separated without multiplying software subscriptions. Shared inboxes risk leaking one client's knowledge base or status incident into another client's AI replies, while ad-hoc email threads make SLA tracking impossible.`,
    architectureOverview: `${name} supports both dedicated workspaces (enforced by PostgreSQL Row-Level Security for strict client-level isolation) and multi-brand configuration within Business and Enterprise plans. Each brand maintains its own custom portal domain, DKIM sending identity, widget styling, and knowledge scope, while support specialists work across structured queues with clear brand context.`,
    workflowNotes: [
      {
        heading: "Database-enforced boundaries, not UI filters",
        body: `Every workspace query executes inside a scoped PostgreSQL RLS context. Retrieval, embeddings, pending actions, and portal routes cannot accidentally cross workspace lines.`,
      },
      {
        heading: "Brand-accurate email and portal experiences",
        body: `Each brand publishes its own help center, feedback board, roadmap, changelog, and status page on a verified custom hostname, backed by per-brand DKIM email authentication.`,
      },
      {
        heading: "Unified operational standards across every client",
        body: `Agencies standardize SLA targets, macros, decline policies, and onboarding eval runs via the OpenAPI REST surface or MCP server so spinning up a new client portal takes hours instead of weeks.`,
      },
    ],
    rollout: [
      {
        phase: "Phase 01",
        window: "Week 1",
        title: "Provision workspace topology and custom domains",
        summary:
          "Decide between multi-brand inside one workspace (sister products) or isolated workspaces (separate legal clients) and verify DNS records.",
        deliverables: [
          "Workspace and brand architecture defined",
          "Custom portal domains and DKIM sending records verified",
          "Role-based permissions assigned per brand or client team",
        ],
      },
      {
        phase: "Phase 02",
        window: "Week 2",
        title: "Seed brand-specific knowledge and widget themes",
        summary:
          "Upload brand documentation, configure brand-specific widget styling, and verify audience visibility rules.",
        deliverables: [
          "Brand help centers populated and indexed independently",
          "Zero-branding widget embeds deployed per storefront or app",
          "Brand-specific status components and incident workflows configured",
        ],
      },
      {
        phase: "Phase 03",
        window: "Week 3",
        title: "Automate SLA routing and repeatable client onboarding",
        summary:
          "Apply SLA policies, macros, and API/MCP templates so new client portals launch with pre-tested guardrails.",
        deliverables: [
          "SLA targets and automated escalation rules active per queue",
          "Repeatable onboarding checklist via REST API and MCP tools",
          "Per-brand analytics dashboards tracking volume and AI resolution",
        ],
      },
    ],
    honestDisclosure: `This is a Reference Architecture illustrating shipped multi-brand, custom-domain, and PostgreSQL RLS capabilities in ${name}. No synthetic client logos or third-party testimonials are included.`,
    faqs: [
      {
        question: "When should we use multi-brand vs. separate workspaces?",
        answer: `Use multi-brand inside one Business or Enterprise workspace when one team supports sibling products under one company. Use separate workspaces when serving distinct legal clients that require strict PostgreSQL RLS isolation.`,
      },
      {
        question: "Can each brand have its own sending email domain?",
        answer: `Yes. Custom sending domains with DKIM verification ensure customer replies arrive from each brand's own domain rather than a generic shared address.`,
      },
      {
        question:
          "Does white-labeling remove platform branding from widgets and portals?",
        answer: `Yes. Starting on the Growth plan, portals, help centers, and embedded widgets run without ${name} branding.`,
      },
    ],
  },
  {
    slug: "developer-tools-github",
    badge: "Reference Architecture",
    title:
      "Reference Architecture: GitHub Issues Inbox + Verified Releases for Dev Tools",
    shortTitle: "Developer tools & GitHub Issues inbox",
    useCase: "Developer Tools",
    segment: "Developer Platforms",
    teamProfile:
      "API platforms, SDK makers, and developer-first infrastructure teams",
    summary: `How developer-tools teams unify GitHub Issues, technical docs, native SDK feedback, and API-driven release announcements without forcing developers into a legacy ticket form.`,
    eyebrow: "REFERENCE ARCHITECTURE · DEVELOPER TOOLS",
    highlightPhrase: "GitHub Issues Inbox",
    stackReplaced: [
      "Untriaged GitHub Issues across 5+ repos",
      "Disconnected Discord/email support",
      "Manual release-note issue closing",
    ],
    channelsEnabled: [
      "Bidirectional GitHub Issues Inbox",
      "Docs-Indexed AI Agent + Web Sources",
      "4 Native Mobile & Web SDK Widgets",
      "OpenAPI REST + Published MCP Server",
    ],
    guardrailMode: "Technical doc citation guard + version-aware web sources",
    metrics: [
      {
        value: "2-Way",
        label: "GitHub Issues sync",
        detail:
          "Repository issues arrive as support conversations and teammate replies post back directly as GitHub comments.",
        fillRatio: 1,
      },
      {
        value: "960+",
        label: "OpenAPI operations",
        detail:
          "Automate triage, knowledge sync, and release announcements directly from CI/CD pipelines or coding agents.",
        fillRatio: 0.95,
      },
      {
        value: "4",
        label: "Native mobile SDKs + web widget",
        detail:
          "Swift, Android/Kotlin, Flutter, React Native, and framework-native web packages ship with unified telemetry.",
        fillRatio: 0.85,
      },
    ],
    problemStatement: `Developer-first teams receive bug reports in GitHub Issues, integration questions over email, and SDK requests inside in-app widgets. Support engineers lose context switching between repositories and helpdesks, and developers rarely learn when a requested SDK fix lands in a minor release.`,
    architectureOverview: `This reference architecture connects GitHub repositories directly into the ${name} inbox alongside email and the web widget. Documentation sites are indexed as structured web sources (up to 100 URLs) and Markdown articles so the AI agent answers API questions with verbatim citations and links to exact doc pages. Verified releases link engineering tasks and feedback posts directly to published changelog entries.`,
    workflowNotes: [
      {
        heading: "Meet developers where they already file issues",
        body: `GitHub issues ingest automatically into the shared support queue. Replies written by support or engineering post back as GitHub comments, preserving full auditability and SLA visibility.`,
      },
      {
        heading: "Citation-first answers for technical documentation",
        body: `Developers distrust hand-wavy AI answers. Because every reply requires verified retrieved sources and links directly to the cited documentation excerpt, developers can verify code flags and endpoints immediately.`,
      },
      {
        heading: "CI/CD and coding-agent native operations",
        body: `Teams wire the published MCP server and OpenAPI endpoints into release workflows so new documentation updates sync automatically and changelog drafts pull directly from linked shipped items.`,
      },
    ],
    rollout: [
      {
        phase: "Phase 01",
        window: "Week 1",
        title: "Connect GitHub repositories and ingest technical docs",
        summary:
          "Enable bidirectional GitHub Issues inbox sync and index public API documentation and SDK references.",
        deliverables: [
          "GitHub Issues flowing bidirectionally into the shared inbox",
          "Documentation URLs and Markdown guides indexed for hybrid retrieval",
          "Protected technical terms configured for clean multilingual translation",
        ],
      },
      {
        phase: "Phase 02",
        window: "Week 2",
        title: "Ship in-app diagnostics and MCP workflows",
        summary:
          "Embed the web or native mobile SDK inside developer dashboards and connect internal status/diagnostics tools via Remote MCP.",
        deliverables: [
          "Web widget or native mobile SDK embedded with verified user tokens",
          "Remote MCP read-only tools inspecting webhook logs or API key status",
          "Draft mode reviewed by developer relations engineers",
        ],
      },
      {
        phase: "Phase 03",
        window: "Week 3",
        title: "Close the release loop with verified changelogs",
        summary:
          "Pass pre-auto eval gates, link GitHub tasks to feedback boards, and automate requester notifications on every release.",
        deliverables: [
          "Eval gate verified on technical API questions and security decline rules",
          "Public roadmap and changelog synced with shipped tasks",
          "Automated notifications sent to every developer who upvoted or reported an issue",
        ],
      },
    ],
    honestDisclosure: `This is a Reference Architecture built strictly on shipped ${name} capabilities for developer-tools teams — including GitHub Issues inbox sync, web source indexing, native SDKs, OpenAPI endpoints, and MCP integration.`,
    faqs: [
      {
        question:
          "Do GitHub replies appear under our repository thread seamlessly?",
        answer: `Yes. Teammate replies in the ${name} inbox post back as GitHub issue comments, keeping public repository threads accurate while letting support teams manage SLAs and internal notes privately.`,
      },
      {
        question:
          "Can we sync Markdown documentation from our repository into the Help Center?",
        answer: `Yes. You can index live documentation URLs via Web Sources or push Markdown articles programmatically through the OpenAPI REST API or MCP server during CI builds.`,
      },
      {
        question: "Which mobile and web frameworks have native packages?",
        answer: `The web messenger ships for vanilla HTML, React, Next.js, Vue, Svelte, Solid, Web Components, Tauri, and Electron, alongside native SDKs for Swift (iOS), Android (Kotlin), Flutter, and React Native.`,
      },
    ],
  },
];

export function getCustomerStory(slug: string): CustomerStory | undefined {
  return customerStories.find((story) => story.slug === slug);
}

export function getRelatedCustomerStories(slug: string): CustomerStory[] {
  return customerStories.filter((story) => story.slug !== slug);
}
