import { brand } from "@kaneo/branding";
import { integrationCount } from "./integrations";
import type { Visual } from "./vignettes";

// Homepage copy. Every claim maps to shipped code; see REDESIGN_PLAN.md §2 before adding one.
// The brand is lowercase everywhere, like the wordmark, even at the start of a sentence.
const name = brand.name;

type Point = { title: string; body: string; href?: string; visual: Visual };
type Card = { label: string; title: string; body: string; visual?: Visual };
// One line of a scripted use-case conversation; `system` lines are product events.
export type ScriptLine = {
  from: "customer" | "team" | "assistant" | "system";
  text: string;
};

export const links = {
  signUp: "https://cloud.kaneo.app/auth/sign-up",
  signIn: "https://cloud.kaneo.app/auth/sign-in",
  api: "/api-reference",
  integrations: "/docs/core/integrations",
};

export const home = {
  // apps/www owns its search snippet; the shared i18n `landing.seo` still describes apps/site.
  seo: {
    title: `${brand.name}: customer support that ships what customers ask for`,
    description: `${name} brings your inbox, AI assistant, help center, feedback boards, roadmap and changelog together, so the people who asked hear when it ships.`,
  },
  nav: {
    // Kept here, not read from the shared i18n file: importing that file into the client
    // navbar shipped all 230 KB of it to every page.
    homeLabel: `${brand.name} home`,
    menu: "Menu",
    closeMenu: "Close menu",
    product: "Product",
    solutions: "Solutions",
    resources: "Resources",
    pricing: "Pricing",
    signIn: "Sign in",
    productItems: [
      {
        href: "/product/inbox",
        label: "Inbox",
        description: "Chat, email, portal and GitHub in one queue",
      },
      {
        href: "/product/ai",
        label: "AI assistant",
        description: "Answers from your content, hands off cleanly",
      },
      {
        href: "/product/help-center",
        label: "Help center",
        description: "A searchable knowledge base on your domain",
      },
      {
        href: "/product/status",
        label: "Status page",
        description: "Live status, incidents and maintenance",
      },
      {
        href: "/product/widget",
        label: "Messenger widget",
        description: "Chat, articles and feedback in one embed",
      },
      {
        href: "/product/feedback",
        label: "Feedback boards",
        description: "Votes, comments and duplicate merging",
      },
      {
        href: "/product/roadmap-changelog",
        label: "Roadmap & changelog",
        description: "Show what's next, announce what shipped",
      },
      {
        href: "/product/projects",
        label: "Projects",
        description: "Boards, lists and timelines for the work",
      },
    ],
    productMore: [
      { href: "/features", label: "All features" },
      { href: "/integrations", label: "Integrations" },
    ],
    productFeature: {
      href: "/product/inbox",
      label: "Take a look at the inbox",
    },
    solutionItems: [
      {
        href: "/solutions/saas",
        label: "SaaS support",
        description: "Answer fast, then fix the cause",
      },
      {
        href: "/solutions/product",
        label: "Product teams",
        description: "Decide with real demand",
      },
      {
        href: "/solutions/agencies",
        label: "Agencies",
        description: "One workspace per client",
      },
      {
        href: "/solutions/developer-tools",
        label: "Developer tools",
        description: "Turn issues into a roadmap",
      },
    ],
    solutionMore: [
      { href: "/security", label: "Security" },
      { href: "/alternatives", label: "Compare" },
      { href: "/demo", label: "Talk to us" },
    ],
    resourceItems: [
      {
        href: "/docs",
        label: "Documentation",
        description: "Set up and configure",
      },
      {
        href: "/api-reference",
        label: "API reference",
        description: "REST endpoints, webhooks and MCP",
      },
      {
        href: "/guides",
        label: "Guides",
        description: "Practical how-tos for your team",
      },
    ],
  },
  hero: {
    title: `Meet ${name}`,
    titleAccent: "Support that ships what customers ask for",
    // The phrase in titleAccent the hero marks with the highlighter.
    titleHighlight: "ships",
    leadMuted:
      "Inbox, AI assistant and help center, with feedback boards, a roadmap and a changelog built in.",
    description: `${name} is customer support with the feedback loop built in. Inbox, AI assistant and help center, plus feedback boards, a roadmap and a changelog that tells people when their request ships.`,
    primaryCta: "Start free",
    secondaryCta: "Talk to us",
    note: "14-day free trial. No credit card required.",
    proof: ["AI replies included in every plan"],
  },
  // Captions and transcript for the tour; they match public/videos/tour.vtt.
  tour: {
    cta: "Watch the 1-minute tour",
    title: "A one-minute tour",
    description:
      "The real product with sample data, from a question to a shipped request.",
    steps: [
      "A customer asks in the inbox whether the CSV export can include comments.",
      "The reply links her request on the roadmap and adds her vote.",
      "Autopilot spots the same kind of request in other conversations.",
      "The roadmap shows what is planned, with every vote attached.",
      "When a request ships, the changelog names it and tells the people who asked.",
      "The help center answers the next person before they write in.",
    ],
  },
  // Facts anyone can check today. This row is where customer logos go once we have
  // permission to show them; until then it carries no logos, quotes or counts.
  proof: {
    title: "Why teams can trust it",
    items: [
      {
        title: "AI replies included",
        body: "1,000 to 20,000 a month, unlimited on your key.",
      },
      {
        title: "No seat fees",
        body: "Unlimited members from Growth up.",
      },
      {
        title: "Your data stays yours",
        body: "GDPR export and erasure, retention rules.",
      },
      {
        title: "Security built in",
        body: "Roles, expiring API keys, row-level security.",
      },
    ],
    cta: "See security",
  },
  tabs: [
    { id: "inbox", label: "Inbox" },
    { id: "assistant", label: "AI assistant" },
    { id: "help", label: "Help center" },
    { id: "feedback", label: "Feedback & roadmap" },
    { id: "projects", label: "Projects" },
  ],
  integrations: {
    title: "Works with the tools you already run",
    all: `All ${integrationCount} integrations`,
    names: [
      "GitHub",
      "GitLab",
      "Slack",
      "Microsoft Teams",
      "Discord",
      "Linear",
      "Jira",
      "Zendesk",
      "Intercom",
      "HubSpot",
      "Salesforce",
      "Stripe",
      "Zapier",
      "n8n",
      "Make",
      "Notion",
    ],
  },
  assistant: {
    eyebrow: "AI assistant",
    title: "An assistant that answers from what you publish",
    subtitle: "and hands the hard ones to your team",
    description:
      "It replies in the widget, passes the hard questions to your team with a note, and turns what it couldn't answer into drafts you approve.",
    points: [
      {
        title: "Grounded in your content",
        body: "Help center articles, feedback posts, changelog entries, your status page, snippets, and uploaded documents (Admin UI or REST API).",
        visual: "assistant-sources",
      },
      {
        title: "Replies in the widget, in your voice",
        body: "In the assistant's name and voice, at the answer length you choose, following your extra instructions.",
        visual: "assistant-answer",
      },
      {
        title: "Passes the hard ones to your team",
        body: "When it can't help, it passes the conversation to your team with a private note.",
        visual: "assistant-handoff",
      },
      {
        title: "Summaries for whoever picks it up",
        body: "Conversation summaries in every thread, so anyone can pick up where a teammate left off.",
        visual: "assistant-summary",
      },
    ] satisfies Point[],
    outcomes: {
      title: "Every question ends one of three ways",
      body: "Answered from your content, passed to your team with a note, or saved as a gap your team fills once.",
    },
    cards: [
      {
        label: "Knowledge gaps",
        title: "Fills its own gaps",
        body: "Questions the AI couldn't answer wait for review, so your team can answer once and teach it.",
        visual: "knowledge-gaps",
      },
      {
        label: "Autopilot",
        title: "Spots feedback in conversations",
        body: "Autopilot finds feature requests in support threads. Accept each one as a new post or a vote.",
        visual: "autopilot-signal",
      },
      {
        label: "Bring your own model",
        title: "Your model, your keys",
        body: "Use the AI replies in your plan, or connect your own OpenAI, Anthropic, or OpenRouter key in the Admin UI or through the REST API for unlimited replies.",
      },
    ] satisfies Card[],
  },
  inbox: {
    eyebrow: "Inbox",
    title: "One queue for every channel",
    subtitle: "chat, email, voice, social, SMS, portal and GitHub",
    description:
      "Website chat, email, Voice AI, WhatsApp, Instagram DM, Facebook Messenger, Discord, SMS, the customer portal and GitHub issues land in one shared queue.",
    points: [
      {
        title: "A messenger that looks like yours",
        body: "Embed the widget with one script or the React SDK, then match your brand.",
        href: "/product/widget",
        visual: "brand-widget",
      },
      {
        title: "Email, threaded like chat",
        body: "Inbound forwarding, your own sending domain and DKIM, replies in the same thread.",
        href: "/product/inbox",
        visual: "email-thread",
      },
      {
        title: "GitHub issues as conversations",
        body: "Connect a repository and its issues arrive in the inbox next to everything else.",
        href: links.integrations,
        visual: "github-issue",
      },
      {
        title: "An open API for everything else",
        body: "REST API, webhooks and an MCP server for AI agents.",
        href: links.api,
        visual: "api-request",
      },
    ] satisfies Point[],
  },
  loop: {
    eyebrow: "The feedback loop",
    title: "From conversation to changelog",
    subtitle: "the people who asked hear when it ships",
    description:
      "Most support tools stop at the reply. Here a request keeps moving until it ships, and the people who asked hear about it.",
    // One tab per step on the homepage, each over the real screen for that step.
    steps: [
      {
        label: "Conversation",
        title: "A customer asks for something",
        subtitle: "in chat, email, the portal or a GitHub issue",
        body: "Every channel lands in one shared queue, so the request starts as a conversation your team answers.",
      },
      {
        label: "Feedback post",
        title: "It becomes a request",
        subtitle: "counted once, with every vote",
        body: "Link the conversation to a feedback post, or add the requests Autopilot finds in your conversations. Duplicates merge and votes add up.",
      },
      {
        label: "Roadmap",
        title: "It moves on the roadmap",
        subtitle: "planned, in progress, done",
        body: "Your team moves the post through its statuses, and the people following it get each update.",
      },
      {
        label: "Task",
        title: "Your team builds it",
        subtitle: "linked to a task on your boards",
        body: "Create a task from the post or link one in your project boards, so the work and the request stay connected.",
      },
      {
        label: "Changelog",
        title: "You ship it and say so",
        subtitle: "the people who asked are told",
        body: "Publish a changelog entry that names the request. Subscribers and the customers who asked get the update.",
      },
    ],
  },
  // Shown under the inbox points: the small things that make a shared queue work.
  workflows: {
    cards: [
      {
        label: "Triage",
        title: "Sort new requests in one place",
        body: "A triage queue for incoming feedback, and inbox views for mine, unassigned, open and queued.",
        visual: "triage-queue",
      },
      {
        label: "Duplicates",
        title: "Catch repeats before they pile up",
        body: "Duplicate detection suggests merges, so one request keeps all its votes.",
        visual: "duplicate-pair",
      },
      {
        label: "Collision",
        title: "Never reply over a teammate",
        body: "See who is viewing and replying, and get a warning before a note goes to a customer.",
        visual: "reply-guardrail",
      },
    ] satisfies Card[],
    apiNote:
      "Macros, visual DAG automation workflows, and SLA policies are built into the Admin UI and also scriptable through the REST API.",
  },
  helpCenter: {
    eyebrow: "Help center",
    title: "Answers customers find on their own",
    subtitle: "in every language, on your own domain",
    description:
      "A public knowledge base people can search at any hour, and a status page beside it.",
    points: [
      {
        title: "Published in each language",
        body: "Collections and a page per locale for every language you write in.",
        visual: "help-languages",
      },
      {
        title: "On help.yourcompany.com",
        body: "Custom domain, branding and languages, set from your workspace settings.",
        visual: "help-domain",
      },
      {
        title: "Feeds the assistant",
        body: "Articles become knowledge the AI uses to answer widget conversations.",
        visual: "help-knowledge",
      },
      {
        title: "Suggested while customers write",
        body: "Relevant articles appear as customers type a question or post feedback.",
        visual: "help-suggestions",
      },
    ] satisfies Point[],
    apiNote:
      "Articles and collections can be authored in the Help Center Admin UI or managed programmatically through the REST API.",
    status: {
      title: "Plus a status page",
      body: "A public page with current status, incident history and upcoming maintenance, in the same workspace — managed in the Status Page Admin UI or automated through the REST API.",
    },
  },
  useCases: {
    eyebrow: "Use cases",
    title: "Built for teams that ship",
    tabs: [
      {
        id: "saas",
        label: "SaaS support",
        heading: "Answer fast, then fix the cause.",
        bullets: [
          "Messenger, email and portal in one queue",
          "AI answers in the widget, with a clean handoff",
          "Link requests to tasks in your project boards",
        ],
        href: "/guides/shared-inbox-for-small-teams",
        script: [
          {
            from: "customer",
            text: "SSO sign-in loops back to the login page after the update.",
          },
          {
            from: "assistant",
            text: "That happens when the callback URL in your identity provider doesn't match. The article on SSO setup shows where to check it.",
          },
          {
            from: "customer",
            text: "Fixed, thanks. Can I also get a refund for a seat I added by mistake?",
          },
          {
            from: "assistant",
            text: "I can't change billing, so I've passed this to the team.",
          },
        ] satisfies ScriptLine[],
      },
      {
        id: "product",
        label: "Product teams",
        heading: "Decide with real demand, not the loudest voice.",
        bullets: [
          "Voting boards with duplicate merge",
          "Roadmap your customers can follow",
          "Changelog that notifies who asked",
        ],
        href: "/guides/customer-feedback-board",
        script: [
          { from: "customer", text: "Any plans for a two-way Linear sync?" },
          {
            from: "team",
            text: "It's on our roadmap. I added your vote, so you'll hear when it ships.",
          },
          {
            from: "system",
            text: "Added the customer's vote to “Linear two-way sync”.",
          },
          {
            from: "system",
            text: "Shipped: the changelog entry notifies subscribers",
          },
        ] satisfies ScriptLine[],
      },
      {
        id: "agencies",
        label: "Agencies",
        heading: "One workspace per client, nothing leaks.",
        bullets: [
          "Separate workspaces and portals",
          "Branded portal on the client's domain",
          "Time entries on every task",
        ],
        href: "/guides/how-to-set-up-a-help-center",
        script: [
          {
            from: "customer",
            text: "Could you update the copy on our pricing page this week?",
          },
          {
            from: "team",
            text: "On it. I made a task for this sprint and linked it here.",
          },
          { from: "system", text: "Task created in Client website" },
          { from: "system", text: "1h 30m logged on the task" },
        ] satisfies ScriptLine[],
      },
      {
        id: "developer-tools",
        label: "Developer tools",
        heading: "Turn issues and requests into a roadmap.",
        bullets: [
          "GitHub issues straight into the inbox",
          "Public feedback boards and roadmap",
          "Changelog that notifies who asked",
        ],
        href: "/guides/github-issues-kanban-board",
        script: [
          { from: "system", text: "New GitHub issue #412 in yourorg/app" },
          {
            from: "customer",
            text: "Webhook retries stop after 3 attempts.",
          },
          {
            from: "team",
            text: "Thanks for the report. It's linked to a task on our board now.",
          },
          { from: "system", text: "Linked task: Retry webhooks with backoff" },
        ] satisfies ScriptLine[],
      },
    ],
    cta: "Read the guide",
    primaryCta: "Start free",
    assistantName: "Assistant",
  },
  // The fifth chapter: controls that ship on every plan.
  security: {
    eyebrow: "Security",
    title: "Built for teams with a security review",
    subtitle: "with privacy tools in every workspace",
    description:
      "Roles decide who sees what, API keys expire, and privacy tools handle export, erasure and retention. Enterprise adds single sign-on with your identity provider.",
    cta: "Read about security",
    trust: [
      "Roles and permissions",
      "API keys with expiry",
      "GDPR export and erasure",
      "Retention policies",
      "Row-level security for support data",
      "SSO with your identity provider on Enterprise",
    ],
  },
  founder: {
    title: `Why ${name} exists`,
    intro: `I'm Yoan, and I'm building ${name} because support, feedback and product work kept living in separate tools. A customer asked for something in one place, the request was tracked in another, and the people who asked rarely heard back.`,
    problem:
      "Every handoff between those tools lost context. Conversations ended at the reply, requests piled up in spreadsheets, and shipped work never found its way back to the customer.",
    principle: `${name} keeps the whole loop in one place: the conversation, the request, the roadmap, the work and the changelog that tells people it shipped. Every feature has to earn its place by shortening that loop.`,
    signature: "Yoan",
    role: `Founder of ${name}`,
  },
  // The numbered map of the product, each part linked to its page.
  capabilities: {
    title: "Everything in one workspace",
    subtitle: "nothing you have to buy twice",
  },
  why: {
    title: `Why ${name} exists`,
    subtitle: "support, feedback and product in one loop",
  },
  // The homepage teaser; prices and limits come from lib/pricing.ts.
  pricing: {
    title: "Simple pricing",
    subtitle: "AI replies included, no seat fees from Growth up",
    cta: "Compare every plan",
  },
  closing: {
    title: "Answer customers.",
    subtitle: "Then ship what they asked for.",
    primaryCta: "Start free",
    secondaryCta: "Talk to us",
  },
};
