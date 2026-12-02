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
      { href: "/demo", label: "Talk to us" },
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
  announcement: {
    tag: "New",
    text: "Roadmap and changelog that notify the customers who asked",
    href: "/product/roadmap-changelog",
  },
  assistant: {
    eyebrow: "AI assistant",
    title: "An assistant that knows your product",
    description:
      "It answers customers in the widget, hands off to your team when it can't help, and learns from what it couldn't answer.",
    points: [
      {
        title: "Learns from your own content",
        body: "Help center articles, feedback posts, changelog entries, your status page and documents uploaded through the API.",
      },
      {
        title: "Answers new widget conversations",
        body: "In the assistant's name and voice, at the answer length you choose, following your extra instructions.",
      },
      {
        title: "Hands off cleanly",
        body: "When it can't help, it passes the conversation to your team with a private note.",
      },
      {
        title: "A copilot for teammates",
        body: "Conversation summaries in every thread, so anyone can pick up where a teammate left off.",
      },
    ],
    cards: [
      {
        title: "Fills its own gaps",
        body: "Questions the AI couldn't answer wait for review, so your team can answer once and teach it.",
      },
      {
        title: "Spots feedback in conversations",
        body: "Autopilot finds feature requests in support threads. Accept each one as a new post or a vote.",
      },
      {
        title: "Your model, your keys",
        body: "Self-hosted instances use the model provider you configure. Cloud workspaces can add their own key through the API.",
      },
    ],
  },
  inbox: {
    eyebrow: "One inbox",
    title: "Every conversation in one place",
    description:
      "Website chat, email, the customer portal and GitHub issues land in one shared queue.",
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
        title: "GitHub issues as conversations",
        body: "Connect a repository and its issues arrive in the inbox next to everything else.",
        href: links.integrations,
      },
      {
        title: "An open API for everything else",
        body: "REST API, webhooks and an MCP server for AI agents.",
        href: links.api,
      },
    ],
    code: `curl -X POST "$API/quills/$WORKSPACE_ID/tickets" \\
  -H "Authorization: Bearer $API_KEY" \\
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
        body: "Create or link a task in your project boards.",
      },
      {
        label: "Changelog",
        body: "Publish the entry and notify subscribers.",
      },
    ],
  },
  workflows: {
    eyebrow: "Work faster",
    title: "Less clicking, more resolving",
    cards: [
      {
        tag: "Triage",
        title: "Sort new requests in one place",
        body: "A triage queue for incoming feedback, and inbox views for mine, unassigned, open and queued.",
      },
      {
        tag: "Duplicates",
        title: "Catch repeats before they pile up",
        body: "Duplicate detection suggests merges, so one request keeps all its votes.",
      },
      {
        tag: "Collision",
        title: "Never reply over a teammate",
        body: "See who is viewing and replying, and get a warning before a note goes to a customer.",
      },
    ],
    apiNote:
      "Macros, automation workflows and SLA policies are available through the REST API.",
  },
  helpCenter: {
    eyebrow: "Help center",
    title: "The best conversation is the one nobody had to start",
    description:
      "A public knowledge base customers can browse and search at any hour.",
    points: [
      {
        title: "Every article in every language",
        body: "Collections and a page per locale for every language you publish.",
      },
      {
        title: "On your own domain",
        body: "Custom domain, branding and languages, set from your workspace settings.",
      },
      {
        title: "Feeds the assistant",
        body: "Articles become knowledge the AI uses to answer widget conversations.",
      },
      {
        title: "Suggested while customers write",
        body: "Relevant articles appear as customers type a question or post feedback.",
      },
    ],
    apiNote:
      "Articles and collections are written and managed through the REST API.",
    status: {
      title: "Plus a status page",
      body: "A public page with current status, incident history and upcoming maintenance, in the same workspace. Incidents are posted through the API.",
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
          "Branded portal on the client's domain",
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
      "Admin audit log",
      "GDPR export and erasure",
      "Retention policies",
      "Row-level security for support data",
    ],
  },
  closing: {
    title: "Give your customers a better answer today.",
    primaryCta: "Start free",
    secondaryCta: "Talk to us",
  },
};
