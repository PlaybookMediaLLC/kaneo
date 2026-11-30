import { brand } from "@kaneo/branding";

// Homepage copy. Every claim maps to shipped code; see REDESIGN_PLAN.md §2 before adding one.
const name = brand.name.charAt(0).toUpperCase() + brand.name.slice(1);

export const links = {
  signUp: "https://cloud.kaneo.app/auth/sign-up",
  signIn: "https://cloud.kaneo.app/auth/sign-in",
  github: "https://github.com/usekaneo/kaneo",
  selfHost: "/docs/core",
  api: "/api-reference",
  mcp: "/guides/project-management-mcp-ai-agents",
  integrations: "/docs/core/integrations/github/setup",
};

export const home = {
  nav: {
    product: "Product",
    solutions: "Solutions",
    productItems: [
      { href: "/product/inbox", label: "Inbox" },
      { href: "/product/ai", label: "AI assistant" },
      { href: "/product/help-center", label: "Help center" },
      { href: "/product/status", label: "Status page" },
      { href: "/product/widget", label: "Messenger widget" },
      { href: "/product/feedback", label: "Feedback boards" },
      { href: "/product/roadmap-changelog", label: "Roadmap & changelog" },
      { href: "/product/projects", label: "Projects" },
      { href: "/mobile", label: "Mobile app" },
      { href: "/integrations", label: "Integrations" },
      { href: "/features", label: "All features" },
    ],
    solutionItems: [
      { href: "/solutions/saas", label: "SaaS support" },
      { href: "/solutions/product", label: "Product teams" },
      { href: "/solutions/agencies", label: "Agencies" },
      { href: "/solutions/oss", label: "Open source" },
      { href: "/security", label: "Security" },
      { href: "/alternatives", label: "Compare" },
    ],
  },
  hero: {
    eyebrow: "Open source · Self-host or cloud",
    title: "Customer support, feedback and projects.",
    titleAccent: "One calm place.",
    description: `${name} brings your inbox, AI assistant, help center, feedback boards and project boards together, so every customer conversation can end in shipped work.`,
    primaryCta: "Start free",
    secondaryCta: "Self-host it",
    note: "14-day cloud trial. No credit card required.",
    proof: ["Open-source licence", "Docker or Helm", "Redis optional"],
  },
  tabs: [
    { id: "inbox", label: "Inbox" },
    { id: "assistant", label: "AI assistant" },
    { id: "help", label: "Help center" },
    { id: "feedback", label: "Feedback & roadmap" },
    { id: "projects", label: "Projects" },
  ],
  integrations: {
    title: "Connects to the tools you already run",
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
    title: "An assistant that knows your product",
    description:
      "It answers customers, drafts replies for your team and stays inside the rules you set.",
    points: [
      {
        title: "Learns from your sources",
        body: "Help center articles, uploaded documents, PDFs and websites you point it to.",
      },
      {
        title: "Answers where customers ask",
        body: "In the messenger widget and the help center, with the sources it used.",
      },
      {
        title: "Drafts replies for teammates",
        body: "Copilot suggestions, summaries and sentiment on every conversation.",
      },
      {
        title: "Asks before it acts",
        body: "Guardrails, protected terms and actions that wait for a human to approve.",
      },
    ],
    cards: [
      {
        title: "Know what customers keep asking",
        body: "Insights group repeated requests and flag help-center gaps worth an article.",
      },
      {
        title: "Give it a playbook",
        body: "Guidance and skills describe how your team works. The assistant follows them.",
      },
      {
        title: "Measured before it ships",
        body: "A built-in evaluation suite scores drafts, summaries and answers against real cases.",
      },
    ],
  },
  inbox: {
    eyebrow: "One inbox",
    title: "Every conversation in one place",
    description:
      "Website chat, email, the customer portal, Slack and GitHub land in one shared queue.",
    points: [
      {
        title: "A messenger that looks like yours",
        body: "Embed the widget with one script or the React SDK, then match your brand.",
        href: "/product/widget",
      },
      {
        title: "Email, threaded like chat",
        body: "Inbound forwarding, your own sending domain and DKIM, replies in the same thread.",
        href: "/product/inbox",
      },
      {
        title: "Where your users already are",
        body: "Bring Slack threads and GitHub issues into the inbox without copy and paste.",
        href: links.integrations,
      },
      {
        title: "An open API for everything else",
        body: "REST API, webhooks and an MCP server for AI agents.",
        href: links.api,
      },
    ],
    code: `curl -X POST "$API/quills-public/$WORKSPACE/support/tickets" \\
  -H "Content-Type: application/json" \\
  -d '{ "title": "Can I export my data?" }'`,
  },
  loop: {
    eyebrow: "Feedback loop",
    title: "From conversation to changelog",
    description:
      "Most support tools stop at the reply. Here a request keeps moving until it ships, and the people who asked hear about it.",
    steps: [
      { label: "Conversation", body: "A customer asks for something." },
      {
        label: "Feedback post",
        body: "It joins a board. Duplicates merge and votes add up.",
      },
      {
        label: "Roadmap",
        body: "The post moves through planned, in progress and done.",
      },
      {
        label: "Task",
        body: "Linked work in a project board, Gantt chart or GitHub.",
      },
      {
        label: "Changelog",
        body: "Ship it and notify every voter and subscriber.",
      },
    ],
  },
  workflows: {
    eyebrow: "Work faster",
    title: "Less clicking, more resolving",
    cards: [
      {
        tag: "Macros",
        title: "Run a playbook in one click",
        body: "Canned replies and macros that reply, tag and assign together.",
      },
      {
        tag: "Automation",
        title: "Or let it run on its own",
        body: "Visual workflows with triggers, conditions and a history of every run.",
      },
      {
        tag: "SLA",
        title: "Never miss a promise",
        body: "SLA policies, office hours, away replies and wait estimates.",
      },
    ],
  },
  helpCenter: {
    eyebrow: "Help center",
    title: "The best conversation is the one nobody had to start",
    description:
      "A knowledge base customers can search at any hour, kept fresh for you.",
    points: [
      {
        title: "Every article in every language",
        body: "Collections, translations per locale and redirects when you reorganise.",
      },
      {
        title: "On your own domain",
        body: "Custom domain and branding, so it looks like the rest of your site.",
      },
      {
        title: "Answers, not just search",
        body: "AI answers in the widget, search insights and freshness alerts.",
      },
      {
        title: "Learns what's missing",
        body: "Article ratings and searches with no results show where to write next.",
      },
    ],
    status: {
      title: "Plus a status page",
      body: "Components, incidents, scheduled maintenance and subscriber updates, from the same workspace.",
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
          "AI drafts grounded in your docs",
          "Escalate a bug to a linked task in one step",
        ],
        href: "/guides/project-management-for-software-teams",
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
        href: "/guides/how-to-prioritize-tasks",
      },
      {
        id: "agencies",
        label: "Agencies",
        heading: "One workspace per client, nothing leaks.",
        bullets: [
          "Separate workspaces and portals",
          "Branded help center on the client's domain",
          "Time entries on every task",
        ],
        href: "/guides/project-management-for-agencies",
      },
      {
        id: "oss",
        label: "Open source",
        heading: "Turn issues and requests into a roadmap.",
        bullets: [
          "GitHub issues straight into the inbox",
          "Public feedback boards and roadmap",
          "Self-host for free",
        ],
        href: "/guides/github-issues-kanban-board",
      },
    ],
    cta: "Read the guide",
  },
  openSource: {
    eyebrow: "Open source",
    title: "Host it yourself and own your data",
    description:
      "Read the code, run it on your own server, or let us host it. The same product either way.",
    primaryCta: "View on GitHub",
    secondaryCta: "Deployment guide",
    facts: [
      { value: "2", label: "containers: the app and PostgreSQL" },
      { value: "0", label: "extra services required. Redis is optional" },
      { value: "Helm", label: "chart for Kubernetes" },
    ],
    trust: [
      "Roles and permissions",
      "SSO with your identity provider",
      "Audit log",
      "GDPR export and erasure",
      "Retention policies",
      "Workspace isolation in the database",
    ],
  },
  closing: {
    title: "Give your customers a better answer today.",
    primaryCta: "Start free",
    secondaryCta: "Talk to us",
  },
};
