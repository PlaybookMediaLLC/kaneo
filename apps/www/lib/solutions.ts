import { brand } from "@kaneo/branding";
import type { ProductShot } from "@/lib/features";
import { home, type ScriptLine } from "@/lib/home";

const name = brand.name;

// Use-case pages reuse the homepage tab copy and point at the product pages that back each claim.
const products: Record<string, string[]> = {
  saas: ["inbox", "ai", "help-center", "widget"],
  product: ["feedback", "roadmap-changelog", "projects", "widget"],
  agencies: ["projects", "help-center", "inbox", "status"],
  "developer-tools": ["feedback", "roadmap-changelog", "projects", "inbox"],
};

// "How it works" for each team, in plain prose. Every claim here is also on a product page,
// which is where each one was checked against the code. **term** sets a term in white.
const stories: Record<string, string[]> = {
  saas: [
    "Customers reach you from the **messenger widget**, email, the customer portal and GitHub issues, and every message lands in the same queue. The assistant answers new widget conversations from your help center and the other sources you choose, and passes what it can't answer to your team with a private note, so nobody starts from scratch.",
    "When a conversation turns out to be a bug or a missing feature, the teammate links it to a feedback request or opens a task on a project board. The customer stays attached to the **request**, so when the fix ships they hear about it, instead of watching a ticket close without a word.",
  ],
  product: [
    "Requests come from public **feedback boards**, from votes inside the widget and from support conversations, where Autopilot spots feature requests and suggests the matching post. Duplicates are merged with their votes, so each need is counted once, with the customers behind it.",
    "You move requests across the roadmap as plans change, and customers follow them on the public roadmap. When the work ships, a **changelog** entry links the requests it answers and tells the people who asked.",
  ],
  agencies: [
    "Each client gets its own **workspace**, with its own inbox, help center, portal and project boards, so one client never sees another's conversations or tasks. The portal and help center can run on the client's own domain once its DNS record checks out.",
    "A request that arrives in a conversation becomes a **task** on that client's board, linked back to the thread. Teammates log time on each task, and replies to the client stay in the same conversation.",
  ],
  "developer-tools": [
    "Developers report problems where they already work: **GitHub issues** arrive in the inbox as conversations, and replies post back as issue comments. Feature ideas go to public feedback boards, where other users vote and comment.",
    "Requests link to tasks on project boards, and GitHub, GitLab and Gitea issue sync keeps issues and tasks connected. When a release ships, the **changelog** links the requests it answers and tells the people who asked.",
  ],
};

// One real screen per team, with numbered markers on the parts that matter to it. x and y
// are fractions of the screenshot, measured from the captured images (sample data). The
// screens tell one story: Maya at Larkspur Freight asks for comments in CSV exports, her vote
// lands on the planned request (61 votes), and the changelog tells the people who asked.
type Pin = { x: number; y: number; text: string };
type Tour = { title: string; shot: ProductShot; pins: Pin[] };
type SolutionMetric = {
  value: string;
  label: string;
  detail: string;
  fillRatio: number;
};
type SolutionFaq = { question: string; answer: string };

export type Solution = {
  id: string;
  label: string;
  heading: string;
  bullets: string[];
  href: string;
  script: ScriptLine[];
  products: string[];
  story: string[];
  tour?: Tour;
  metrics: SolutionMetric[];
  faq: SolutionFaq[];
};

const tours: Record<string, Tour> = {
  saas: {
    title: "One conversation, from question to request",
    shot: "inbox",
    pins: [
      {
        x: 0.418,
        y: 0.128,
        text: "Maya asks for comments in CSV exports. Chat, email, portal and GitHub all land in this queue.",
      },
      {
        x: 0.46,
        y: 0.379,
        text: "Alex answers and adds her vote to the request that already exists, without leaving the conversation.",
      },
      {
        x: 0.46,
        y: 0.515,
        text: "An internal note records that the request is planned with 61 votes. Maya never sees it.",
      },
      {
        x: 0.891,
        y: 0.211,
        text: "Tags sort conversations by subject, so feature requests are easy to find.",
      },
      {
        x: 0.826,
        y: 0.547,
        text: "The AI summary catches up whoever picks the conversation up next.",
      },
    ],
  },
  product: {
    title: "The roadmap Maya's vote landed on",
    shot: "feedback",
    pins: [
      {
        x: 0.219,
        y: 0.126,
        text: "Requests sit in status columns, and your team moves them as plans change.",
      },
      {
        x: 0.755,
        y: 0.503,
        text: "The request Maya voted for from the inbox: planned, with 61 votes from customers and support.",
      },
      {
        x: 0.047,
        y: 0.276,
        text: "Duplicates wait here to be merged, so each need is counted once with all its votes.",
      },
      {
        x: 0.047,
        y: 0.341,
        text: "Autopilot lists requests it found in support conversations, ready to add as votes.",
      },
      {
        x: 0.047,
        y: 0.144,
        text: "When the work ships, the changelog tells everyone who asked.",
      },
    ],
  },
  agencies: {
    title: "A client's portal, under the client's name",
    shot: "helpCenter",
    pins: [
      {
        x: 0.155,
        y: 0.036,
        text: "The client's name and logo, on the client's own domain from Growth up.",
      },
      {
        x: 0.226,
        y: 0.036,
        text: "Feedback, roadmap, updates, help, status and support in one portal for each client.",
      },
      {
        x: 0.344,
        y: 0.264,
        text: "Their customers search the client's articles before they write in.",
      },
      {
        x: 0.154,
        y: 0.134,
        text: "Articles sit in collections, published per language.",
      },
      {
        x: 0.744,
        y: 0.036,
        text: "Requests go to the client's own feedback board, kept apart from every other client.",
      },
    ],
  },
  "developer-tools": {
    title: "A release, and the requests behind it",
    shot: "changelog",
    pins: [
      {
        x: 0.315,
        y: 0.269,
        text: "Each release gets an entry, written in Markdown or drafted by AI from shipped requests.",
      },
      {
        x: 0.315,
        y: 0.489,
        text: "The requests it answers are linked, with their votes.",
      },
      {
        x: 0.315,
        y: 0.531,
        text: "Everyone who asked for it is told that it shipped.",
      },
      {
        x: 0.315,
        y: 0.641,
        text: "Readers react to each entry, and you see the engagement.",
      },
      {
        x: 0.71,
        y: 0.196,
        text: "Subscribers get new entries by email or RSS.",
      },
    ],
  },
};

const baseMetrics: Record<string, SolutionMetric[]> = {
  saas: [
    {
      value: "$0",
      label: "Per-outcome AI fee",
      detail:
        "Up to 20,000 included AI replies a month, or unlimited on your own model key.",
      fillRatio: 1,
    },
    {
      value: "Unlimited",
      label: "Teammates from Growth up",
      detail:
        "Bring support, product, and engineering into the queue without seat taxes.",
      fillRatio: 0.9,
    },
    {
      value: "1 loop",
      label: "Inbox to changelog",
      detail:
        "Conversations link directly to feedback votes, roadmap items, tasks, and releases.",
      fillRatio: 0.85,
    },
  ],
  product: [
    {
      value: "100%",
      label: "Demand attached to customers",
      detail:
        "Votes from the portal, widget, and support inbox roll up with Stripe/CRM context.",
      fillRatio: 0.95,
    },
    {
      value: "Zero",
      label: "Duplicate counting",
      detail:
        "Duplicate detection merges overlapping posts while keeping every customer vote.",
      fillRatio: 0.85,
    },
    {
      value: "Auto",
      label: "Shipped notifications",
      detail:
        "Changelog entries notify subscribers and every customer who voted for the request.",
      fillRatio: 0.9,
    },
  ],
  agencies: [
    {
      value: "RLS",
      label: "Row-level workspace isolation",
      detail:
        "PostgreSQL Row-Level Security keeps each client's threads and boards separated.",
      fillRatio: 1,
    },
    {
      value: "Custom",
      label: "Client domains & branding",
      detail:
        "Run each portal, help center, and status page on your client's own domain.",
      fillRatio: 0.85,
    },
    {
      value: "Built-in",
      label: "Time tracking on tasks",
      detail:
        "Convert client conversations into project tasks and log billable time directly.",
      fillRatio: 0.8,
    },
  ],
  "developer-tools": [
    {
      value: "2-way",
      label: "GitHub, GitLab & Gitea sync",
      detail:
        "GitHub issues arrive as inbox threads and stay linked to project boards.",
      fillRatio: 0.95,
    },
    {
      value: "MCP",
      label: "Agent-native API & server",
      detail:
        "Operate projects and tasks from Claude Code, Cursor, or Codex over MCP.",
      fillRatio: 0.9,
    },
    {
      value: "4 SDKs",
      label: "Native mobile + web widget",
      detail:
        "Embed in React, Next.js, Vue, Svelte, Swift, Android, Flutter, or React Native.",
      fillRatio: 0.85,
    },
  ],
};

const baseFaqs: Record<string, SolutionFaq[]> = {
  saas: [
    {
      question: "How does the AI assistant hand off complex SaaS tickets?",
      answer:
        "When the assistant hits a decline topic, low confidence, or an explicit request for a human, it hands the thread to your queue with a private summary note so teammates never start from scratch.",
    },
    {
      question: "Do engineers and PMs need paid support seats to see tickets?",
      answer: `No. Growth ($40/mo) and Business ($120/mo) include unlimited workspace members so product managers and engineers can read conversations, link bugs, and leave internal notes at no extra per-seat cost.`,
    },
    {
      question:
        "Can we connect Stripe, HubSpot, or Salesforce for account context?",
      answer:
        "Yes. Growth and above include native Stripe, Segment, HubSpot, Salesforce, Zendesk, Intercom, and Freshdesk connectors so customer tier and MRR appear right beside every conversation.",
    },
  ],
  product: [
    {
      question:
        "How does Autopilot capture requests from support conversations?",
      answer:
        "Autopilot scans support threads for product requests and surfaces suggestions in a review queue where you can add a vote to an existing post or publish a new request in one click.",
    },
    {
      question: "Can we sync prioritized feedback to Jira or Linear?",
      answer:
        "Yes. Connect Jira, Linear, GitHub, GitLab, Asana, ClickUp, monday.com, Notion, Trello, Azure DevOps, or Shortcut to push triaged posts to engineering and sync statuses back.",
    },
    {
      question: "How do customers hear when a requested feature ships?",
      answer:
        "Link shipped feedback posts to a changelog entry. Publishing the entry automatically notifies everyone who voted or subscribed to the linked requests.",
    },
  ],
  agencies: [
    {
      question: "How is client data separated across workspaces?",
      answer:
        "Each workspace has its own inbox, help center, customer portal, feedback boards, and project boards, enforced at the database layer with PostgreSQL Row-Level Security.",
    },
    {
      question: "Can each client portal run on the client's custom domain?",
      answer:
        "Yes. From Growth up, you can connect custom domains for help centers and portals and remove platform branding.",
    },
    {
      question: "Can our team log time on client requests?",
      answer:
        "Yes. Turn any client conversation into a linked task on that client's project board and record time entries right on the task.",
    },
  ],
  "developer-tools": [
    {
      question: "How does the GitHub issues inbox work?",
      answer:
        "Connect a GitHub repository and new issues land in the shared inbox beside chat and email. Replies sent from the inbox post back to GitHub as issue comments.",
    },
    {
      question: "Does it support MCP and coding agents?",
      answer: `Yes. ${name} ships a published MCP server (stdio and HTTP) plus Remote MCP connectors so coding agents can inspect tasks and your AI Customer Agent can call approved external tools.`,
    },
    {
      question:
        "Can we manage help center articles and status incidents from CI?",
      answer:
        "Yes. Help center articles, collections, and status page incidents are managed via the OpenAPI REST API using expiring workspace API keys.",
    },
  ],
};

const existingSolutions: Solution[] = home.useCases.tabs.map((tab) => ({
  ...tab,
  products: products[tab.id] ?? [],
  story: stories[tab.id] ?? [],
  tour: tours[tab.id],
  metrics: baseMetrics[tab.id] ?? [],
  faq: baseFaqs[tab.id] ?? [],
}));

const expandedSolutions: Solution[] = [
  {
    id: "enterprise",
    label: "Enterprise",
    heading: "Multi-brand scale with dedicated EU isolation and SSO.",
    bullets: [
      "Multiple brands with custom domains, localized help centers, and isolated portals",
      "Dedicated Enterprise instance hosted in the EU with its own database and restore-tested daily backups",
      "Enterprise OAuth SSO with back-channel logout, scoped expiring API keys, and immutable audit logs",
      "PostgreSQL Row-Level Security, GDPR ZIP export and erasure, retention policies, and AI spend budgets",
    ],
    href: "/guides/how-many-support-tools-do-you-need",
    script: [
      {
        from: "system",
        text: "OAuth SSO session verified · Brand: Acme Europe (help.acme.eu)",
      },
      {
        from: "customer",
        text: "Can you confirm our data retention window and export last quarter's audit trail?",
      },
      {
        from: "team",
        text: "Done. Your brand workspace enforces a 90-day retention policy and the GDPR export link is ready.",
      },
      {
        from: "system",
        text: "Audit log entry recorded · PostgreSQL RLS boundary enforced",
      },
    ],
    products: ["inbox", "ai", "help-center", "status"],
    story: [
      `Large organizations rarely run one brand or one product line. ${name} lets you manage **multiple brands** under one operational roof — each with its own portal, help center, status page, and custom domain — while **PostgreSQL Row-Level Security** enforces strict workspace isolation at the database layer.`,
      "On Enterprise, your organization runs on a **dedicated EU instance** with its own database, daily restore-tested backups, **OAuth SSO with back-channel logout**, immutable audit logs, GDPR export and erasure, configurable retention rules, and daily/monthly **AI spend budgets** with approval-gated actions.",
    ],
    tour: {
      title: "Multi-brand help centers and portals under strict governance",
      shot: "helpCenter",
      pins: [
        {
          x: 0.155,
          y: 0.036,
          text: "Each brand runs with its own logo, domain, and localized collections.",
        },
        {
          x: 0.344,
          y: 0.264,
          text: "Public knowledge stays strictly separated from team-only internal sources.",
        },
        {
          x: 0.154,
          y: 0.134,
          text: "Articles publish per language with freshness tracking and search insights.",
        },
        {
          x: 0.744,
          y: 0.036,
          text: "Customer identity verifies via HS256 JWT or portal sign-in with workspace RBAC.",
        },
      ],
    },
    metrics: [
      {
        value: "EU",
        label: "Dedicated Enterprise instance",
        detail:
          "Isolated database, your own domain, and daily backups with restore tests.",
        fillRatio: 1,
      },
      {
        value: "RLS",
        label: "PostgreSQL row-level isolation",
        detail:
          "Workspace boundaries enforced inside PostgreSQL alongside immutable audit logs.",
        fillRatio: 1,
      },
      {
        value: "SSO",
        label: "OAuth SSO + back-channel logout",
        detail:
          "Connect your identity provider, enforce RBAC, and expire API keys cleanly.",
        fillRatio: 0.95,
      },
    ],
    faq: [
      {
        question: "What does a dedicated Enterprise instance include?",
        answer:
          "A dedicated instance hosted in the EU with its own PostgreSQL database, your own application domain, OAuth SSO with back-channel logout, daily restore-tested backups, custom AI reply volume, and a direct line to the engineering team.",
      },
      {
        question: "How do multi-brand workspaces work?",
        answer:
          "Business and Enterprise plans support multiple brands so each product line or region can run its own branded portal, help center, widget, and custom sending domain while teammates triage across queues with role-based permissions.",
      },
      {
        question: "How are AI costs and write actions governed at scale?",
        answer:
          "Admins set daily and monthly AI spend budgets with degraded-model fallback, bring their own OpenAI/Anthropic/OpenRouter keys for $0 uncounted replies, and require single-use teammate approval tokens before any Remote MCP write action executes.",
      },
      {
        question: "What privacy and GDPR controls ship built in?",
        answer:
          "Every workspace supports GDPR subject ZIP export, customer erasure, message redaction, IP blocking, and row-level security; Business and Enterprise add configurable data retention policies.",
      },
    ],
  },
  {
    id: "ecommerce",
    label: "Ecommerce",
    heading: "Resolve order and return questions without per-outcome fees.",
    bullets: [
      "Connect Stripe natively and link Shopify or order backends via Remote MCP connectors",
      "Encode return windows, shipping policies, and exchange steps in natural-language Skills/Procedures",
      "Enforce order and refund decline policies with single-use human approval tokens before writes run",
      "Flat monthly pricing with unlimited seasonal support teammates from Growth up",
    ],
    href: "/guides/ai-customer-support-pricing",
    script: [
      {
        from: "customer",
        text: "Order #8421 arrived with a cracked lid. Can I get a replacement or refund?",
      },
      {
        from: "assistant",
        text: "I checked order #8421 via our store connector — it's within the 30-day damage window. I've queued a replacement approval for our team and linked your order details.",
      },
      {
        from: "system",
        text: "Pending MCP action: create_replacement_order · Awaiting teammate approval",
      },
      {
        from: "team",
        text: "Approved — replacement shipped and tracking emailed to the customer.",
      },
    ],
    products: ["inbox", "ai", "widget", "help-center"],
    story: [
      "High-volume order questions punish per-resolution AI pricing and per-seat seasonal staffing. Connect **Stripe** natively and bridge **Shopify** or your fulfillment API through **Remote MCP connectors** so the AI Customer Agent can look up live order and shipping status in real time.",
      "Encode return eligibility, damaged-item rules, and exchange workflows as named **Skills and Procedures**. Pair them with **order and refund decline policies** and `ask` tool permissions so read lookups resolve instantly while refunds or credits always wait for a teammate's single-use approval token.",
    ],
    tour: {
      title: "Customer context, AI drafts, and clean handoffs in one queue",
      shot: "inbox",
      pins: [
        {
          x: 0.418,
          y: 0.128,
          text: "Widget chat and email threads arrive in one queue with order context attached.",
        },
        {
          x: 0.46,
          y: 0.515,
          text: "Private notes capture AI handoff reasons and pending refund approvals out of customer view.",
        },
        {
          x: 0.891,
          y: 0.211,
          text: "Tags separate returns, shipping delays, and product quality issues for reporting.",
        },
        {
          x: 0.826,
          y: 0.547,
          text: "AI summaries catch seasonal teammates up on multi-message threads immediately.",
        },
      ],
    },
    metrics: [
      {
        value: "$0",
        label: "Per-resolution surcharge",
        detail:
          "Peak sales spikes never trigger $0.99-per-outcome bills; bring your own key for $0.",
        fillRatio: 1,
      },
      {
        value: "100",
        label: "Remote MCP connectors & skills",
        detail:
          "Wire Shopify, fulfillment, and billing APIs with per-tool lookup/ask policies.",
        fillRatio: 0.9,
      },
      {
        value: "Unlimited",
        label: "Seasonal support seats",
        detail:
          "Add holiday contractors on Growth ($40/mo) or Business ($120/mo) with zero seat tax.",
        fillRatio: 0.95,
      },
    ],
    faq: [
      {
        question: "How does it connect to Shopify and Stripe?",
        answer:
          "Stripe connects natively with a restricted read-only API key for billing context. For Shopify and custom order/fulfillment systems, register a Remote MCP connector and assign lookup or human-approved ('ask') policies to each tool.",
      },
      {
        question: "Can we prevent the AI from issuing unauthorized refunds?",
        answer:
          "Yes. Set refund and cancellation topics as always_handoff decline policies, or bind refund MCP tools to the 'ask' policy so a teammate must approve a single-use token with a payload diff before any write executes.",
      },
      {
        question:
          "What happens when order volume spikes during BFCM or launches?",
        answer:
          "You pay a flat plan price with unlimited teammates from Growth up. Extra managed AI replies are $10 per 1,000 (100x cheaper than $0.99/outcome), or connect your own OpenAI/Anthropic key for unlimited uncounted replies.",
      },
    ],
  },
  {
    id: "fintech",
    label: "Fintech & Regulated",
    heading: "Grounded AI with hard guardrails before every reply.",
    bullets: [
      "Enforce quote_only citations and always_handoff decline topics on regulated or financial subjects",
      "Mandatory deterministic pre-auto eval gate (POST /assistant/eval-runs) before auto replies activate",
      "Single-use action approval tokens with payload diff previews for every write tool",
      "Zero-training BYOK keys, daily/monthly spend caps, immutable audit logs, and PostgreSQL RLS",
    ],
    href: "/guides/ai-support-agent-on-your-own-docs",
    script: [
      {
        from: "customer",
        text: "What are the wire settlement cutoffs, and can you waive today's transfer limit?",
      },
      {
        from: "assistant",
        text: "Domestic wires submitted before 16:00 ET settle same business day (cited from Wire Transfers Policy). Limit overrides require a specialist — I've escalated this thread with a private note.",
      },
      {
        from: "system",
        text: "Policy guard: quote_only citation verified · Decline topic 'limit_override' → always_handoff",
      },
      {
        from: "team",
        text: "Picked up with full transcript summary — reviewing verified identity now.",
      },
    ],
    products: ["ai", "inbox", "help-center", "status"],
    story: [
      `In financial and regulated environments, an ungrounded answer is worse than no answer at all. ${name}'s AI Customer Agent enforces a **hard retrieval gate** (zero qualifying sources means zero hallucinated guesses), a **post-LLM citation guard**, and configurable **quote_only** and **always_handoff** decline topics so sensitive subjects escalate immediately.`,
      "No channel can switch from Draft to Auto mode without passing the **mandatory pre-auto deterministic eval gate**. Every external write tool over Remote MCP can require **single-use human approval tokens**, and workspaces can run **zero-training BYOK keys** (OpenAI, Anthropic, or OpenRouter) with daily/monthly budgets and PostgreSQL RLS.",
    ],
    tour: {
      title: "Auditable AI assistance paired with deterministic review queues",
      shot: "assistant",
      pins: [
        {
          x: 0.28,
          y: 0.22,
          text: "Start every channel in Draft mode so compliance and support review replies before going Auto.",
        },
        {
          x: 0.52,
          y: 0.42,
          text: "Hard retrieval gating and quote-only policies block ungrounded answers before delivery.",
        },
        {
          x: 0.72,
          y: 0.34,
          text: "Unanswered questions become auditable knowledge gaps for approved documentation updates.",
        },
      ],
    },
    metrics: [
      {
        value: "14 suites",
        label: "Live eval harness & replay gate",
        detail:
          "Deterministic pre-auto guardrail evals must pass before Auto mode unlocks.",
        fillRatio: 1,
      },
      {
        value: "5/hr",
        label: "Runaway reply cap",
        detail:
          "Hard loop prevention plus explicit human-request short-circuiting with zero LLM call.",
        fillRatio: 0.9,
      },
      {
        value: "BYOK",
        label: "Zero-training model control",
        detail:
          "Bring your own encrypted provider keys with daily/monthly spend caps.",
        fillRatio: 0.95,
      },
    ],
    faq: [
      {
        question: "How do quote_only and always_handoff decline topics work?",
        answer:
          "Configure decline topics per workspace: always_handoff routes sensitive topics (such as disputes, account closures, or legal notices) straight to a human with zero AI reply, while quote_only requires verbatim cited policy snippets and escalates if exact grounding is missing.",
      },
      {
        question: "What is the mandatory pre-auto eval gate?",
        answer:
          "Before a channel can be switched to Auto mode, the workspace must pass a deterministic policy replay evaluation run verifying retrieval gating, citation enforcement, decline topics, and escalation triggers.",
      },
      {
        question: "How are write actions over Remote MCP protected?",
        answer:
          "Each Remote MCP tool can be locked to lookup, disabled, or ask. Tools in 'ask' mode generate a pending action with a payload preview and a single-use approval token that only an authorized teammate can execute.",
      },
      {
        question:
          "Can we keep model inference under our own enterprise AI contract?",
        answer:
          "Yes. Add your own encrypted OpenAI, Anthropic, or OpenRouter API key via workspace BYOK settings. Replies on your key run under your provider agreement and are unlimited and uncounted.",
      },
    ],
  },
];

export const solutions: Solution[] = [
  ...existingSolutions,
  ...expandedSolutions,
];

export const solutionPath = (id: string) => `/solutions/${id}`;
