// Product pages (/product/[slug]) and the /features index. Every claim maps to shipped code;
// see REDESIGN_PLAN.md §2 before adding one.

export type Visual =
  | "inbox"
  | "assistant"
  | "help"
  | "roadmap"
  | "status"
  | "changelog"
  | "projects";

export type ProductPage = {
  slug: string;
  name: string;
  title: string;
  description: string;
  metaDescription: string;
  visual: Visual;
  rows: { title: string; body: string }[];
  capabilities: string[];
  faq: { question: string; answer: string }[];
};

export const productPages: ProductPage[] = [
  {
    slug: "inbox",
    name: "Inbox",
    title: "A shared inbox your whole team can work from",
    description:
      "Website chat, email, the customer portal, Slack and GitHub arrive in one queue with clear ownership.",
    metaDescription:
      "Shared inbox for support teams: views, assignment, tickets, SLAs, macros and presence, across chat, email, portal, Slack and GitHub.",
    visual: "inbox",
    rows: [
      {
        title: "Views that match how you work",
        body: "Mine, unassigned, open, queue and all, plus saved views. Assign to a teammate or a team.",
      },
      {
        title: "No two people answering the same customer",
        body: "Presence shows who is viewing and typing. Private notes and participants keep context in the thread.",
      },
      {
        title: "Tickets when it needs follow-through",
        body: "Turn a conversation into a ticket with its own type, status, fields, watchers and linked work.",
      },
    ],
    capabilities: [
      "Tags",
      "Custom attributes",
      "Bulk actions",
      "Merge conversations",
      "Handoff between teams",
      "Scheduled send",
      "Away replies and office hours",
      "SLA policies",
      "Spam and IP blocks",
    ],
    faq: [
      {
        question: "Which channels land in the inbox?",
        answer:
          "The messenger widget, email, the customer portal, Slack, GitHub, and anything you send through the API.",
      },
      {
        question: "Can a conversation become a ticket?",
        answer:
          "Yes. The ticket keeps the conversation history and adds a type, status, custom fields and watchers.",
      },
      {
        question: "Do customers see private notes?",
        answer: "No. Private notes are only visible to teammates.",
      },
    ],
  },
  {
    slug: "ai",
    name: "AI assistant",
    title: "An assistant that knows your product and asks before it acts",
    description:
      "It answers customers from your own content, drafts replies for teammates, and follows the rules you set.",
    metaDescription:
      "AI assistant for customer support: grounded answers, copilot drafts, summaries, guardrails, approvals and budgets, with your own model provider.",
    visual: "assistant",
    rows: [
      {
        title: "Grounded in your sources",
        body: "Help center articles, uploaded documents and PDFs, and websites you choose. Answers show where they came from.",
      },
      {
        title: "A copilot for every teammate",
        body: "Reply drafts, suggestions, conversation and ticket summaries, and sentiment on each thread.",
      },
      {
        title: "Guardrails you control",
        body: "Guidance, skills, protected terms and actions that wait for a teammate to approve them.",
      },
    ],
    capabilities: [
      "Help-center answers",
      "Knowledge gap suggestions",
      "Connectors",
      "Slack assistant",
      "AI spending budgets",
      "Usage analytics",
      "Evaluation suite",
      "Translation",
      "Your own model provider",
    ],
    faq: [
      {
        question: "Which AI model does it use?",
        answer:
          "The one you configure. AI features stay off until a provider is set, and provider keys never leave the server.",
      },
      {
        question: "Can I limit how much it spends?",
        answer: "Yes. Budgets cap AI usage, and analytics show where it went.",
      },
      {
        question: "Will it take actions on its own?",
        answer:
          "Only the ones you allow. Anything sensitive waits as a pending action until a teammate approves it.",
      },
    ],
  },
  {
    slug: "help-center",
    name: "Help center",
    title: "A help center that keeps itself current",
    description:
      "Publish articles in every language your customers speak, on your own domain.",
    metaDescription:
      "Knowledge base with collections, translations, custom domain, AI answers, search insights, article feedback and freshness alerts.",
    visual: "help",
    rows: [
      {
        title: "Organised for browsing",
        body: "Collections and categories, with redirect rules so old links keep working when you reorganise.",
      },
      {
        title: "Every article in every language",
        body: "Translations per locale, with a language switcher customers can use.",
      },
      {
        title: "Knows what's missing",
        body: "Search insights, article ratings and freshness alerts show what to write or update next.",
      },
    ],
    capabilities: [
      "Custom domain",
      "Branding",
      "AI answers",
      "Search in the widget",
      "Article feedback",
      "Freshness tracking",
      "Search insights",
      "Redirect rules",
      "Translations",
    ],
    faq: [
      {
        question: "Can I host it on my own domain?",
        answer:
          "Yes. Point a custom domain at your help center and it serves under your name.",
      },
      {
        question: "Can customers search it from my app?",
        answer:
          "Yes. The messenger widget searches the help center and can answer from it with AI.",
      },
      {
        question: "How do I know an article is out of date?",
        answer:
          "Freshness tracking flags articles that haven't been reviewed recently.",
      },
    ],
  },
  {
    slug: "status",
    name: "Status page",
    title: "Tell customers what's happening before they ask",
    description:
      "A status page in the same workspace as your inbox and help center.",
    metaDescription:
      "Status page with components, groups, incidents, scheduled maintenance, templates and subscriber notifications.",
    visual: "status",
    rows: [
      {
        title: "Components and groups",
        body: "Model your product the way customers see it, grouped by area.",
      },
      {
        title: "Incidents and maintenance",
        body: "Post incidents with updates, and schedule maintenance windows in advance.",
      },
      {
        title: "Subscribers hear first",
        body: "Customers subscribe to updates, so fewer of them open a conversation to ask.",
      },
    ],
    capabilities: [
      "Components",
      "Component groups",
      "Incidents",
      "Scheduled maintenance",
      "Update templates",
      "Subscribers",
    ],
    faq: [
      {
        question: "Is it a separate product?",
        answer:
          "No. It lives in the same workspace as your inbox, help center and feedback boards.",
      },
      {
        question: "Can I reuse wording for common incidents?",
        answer: "Yes. Templates prefill incident updates.",
      },
    ],
  },
  {
    slug: "feedback",
    name: "Feedback boards",
    title: "Collect feedback where customers already talk to you",
    description:
      "Boards, votes and comments, with duplicates merged and demand scored for you.",
    metaDescription:
      "Feedback boards with voting, comments, statuses, duplicate detection, demand scoring, insights and surveys.",
    visual: "roadmap",
    rows: [
      {
        title: "Boards for every audience",
        body: "Public or private boards with statuses, tags and custom fields.",
      },
      {
        title: "One request, counted once",
        body: "Duplicate detection and merging keep votes together. Moderation keeps boards clean.",
      },
      {
        title: "Demand you can rank",
        body: "Scores and insights combine votes, signals and who is asking.",
      },
    ],
    capabilities: [
      "Voting",
      "Comments",
      "Statuses",
      "Tags",
      "Custom fields",
      "Duplicate merge",
      "Moderation",
      "Demand scoring",
      "Surveys and CSAT",
    ],
    faq: [
      {
        question: "Can a support conversation become a feedback post?",
        answer:
          "Yes. Requests from the inbox can be filed as posts, so the customer counts as a vote.",
      },
      {
        question: "Do you support surveys?",
        answer: "Yes, including CSAT after a conversation is resolved.",
      },
    ],
  },
  {
    slug: "roadmap-changelog",
    name: "Roadmap & changelog",
    title: "Show what's next, then tell everyone it shipped",
    description:
      "A public roadmap fed by feedback, and a changelog that notifies the people who asked.",
    metaDescription:
      "Public roadmap and changelog with categories, translations, subscribers, engagement and AI-drafted release notes.",
    visual: "changelog",
    rows: [
      {
        title: "A roadmap customers can follow",
        body: "Columns from planned to shipped, filled from feedback posts.",
      },
      {
        title: "Release notes that write themselves",
        body: "AI drafts a changelog entry from what shipped. Edit it, then publish.",
      },
      {
        title: "Close the loop",
        body: "Subscribers and voters are notified when an entry goes out.",
      },
    ],
    capabilities: [
      "Roadmap columns",
      "Changelog categories",
      "Translations",
      "Subscribers",
      "Engagement tracking",
      "AI drafting",
      "Draft and ship releases",
    ],
    faq: [
      {
        question: "Are voters notified automatically?",
        answer:
          "Yes. People who voted on or subscribed to a post hear about it when it ships.",
      },
      {
        question: "Can the roadmap be private?",
        answer:
          "Yes. Boards and roadmaps can be public or limited to your team.",
      },
    ],
  },
  {
    slug: "projects",
    name: "Projects",
    title: "Project boards that stay out of the way",
    description:
      "Plan and ship the work behind every request, linked back to the customers who asked.",
    metaDescription:
      "Project boards, lists, task relations, custom fields, time tracking, calendar feeds, realtime updates, imports and Git sync.",
    visual: "projects",
    rows: [
      {
        title: "Boards and lists",
        body: "Fast kanban boards and list views that update live for everyone.",
      },
      {
        title: "Linked work",
        body: "Task relations, labels and custom fields. Gantt charts with the Gantt plugin.",
      },
      {
        title: "Connected to your code",
        body: "Sync with GitHub, GitLab and Gitea, and import from Jira, Linear, Trello, Plane and Planka.",
      },
    ],
    capabilities: [
      "Kanban boards",
      "List view",
      "Task relations",
      "Custom fields",
      "Labels",
      "Time entries",
      "Calendar feed",
      "Search",
      "Plugins",
    ],
    faq: [
      {
        question: "Can I import from another tool?",
        answer: "Yes: Jira, Linear, Trello, Plane and Planka.",
      },
      {
        question: "Does it update in real time?",
        answer: "Yes. Changes reach everyone viewing the board straight away.",
      },
    ],
  },
  {
    slug: "widget",
    name: "Messenger widget",
    title: "A messenger that looks like part of your product",
    description:
      "Chat, help articles, feedback and surveys in one widget you can install in minutes.",
    metaDescription:
      "Embeddable messenger widget with a JavaScript SDK and React hooks: chat, help center search, feedback, surveys and user identification.",
    visual: "assistant",
    rows: [
      {
        title: "Install your way",
        body: "One script tag, or the JavaScript SDK with React hooks.",
      },
      {
        title: "Knows who's asking",
        body: "Identify signed-in users with verified tokens. Anonymous visitors merge into their profile when they sign in.",
      },
      {
        title: "More than chat",
        body: "Customers search help articles, post feedback, answer surveys and check their open requests.",
      },
    ],
    capabilities: [
      "JavaScript SDK",
      "React hooks",
      "Verified identity",
      "Anonymous-to-known merge",
      "Help search",
      "Feedback",
      "Surveys",
      "My requests",
      "Brand styling",
    ],
    faq: [
      {
        question: "Does it work with React?",
        answer:
          "Yes. The SDK ships React hooks for initialising the widget and listening to its events.",
      },
      {
        question: "Can I verify who a user is?",
        answer:
          "Yes. Pass a signed token so conversations attach to the right customer.",
      },
    ],
  },
];

export const productPath = (slug: string) => `/product/${slug}`;

// /features: Chatwoot's grouping, with our capability lists.
export const featureGroups = [
  {
    id: "channels",
    title: "Channels",
    items: [
      "Messenger widget",
      "Email with your own domain",
      "Customer portal",
      "Slack",
      "GitHub",
      "REST API and webhooks",
      "MCP server for AI agents",
    ],
    href: productPath("widget"),
  },
  {
    id: "inbox",
    title: "Inbox",
    items: [
      "Shared views",
      "Assignment and teams",
      "Tickets",
      "Tags and attributes",
      "Private notes",
      "Presence",
      "Bulk actions",
      "Merge and handoff",
      "Scheduled send",
    ],
    href: productPath("inbox"),
  },
  {
    id: "ai",
    title: "AI and automation",
    items: [
      "Grounded answers",
      "Copilot drafts",
      "Summaries and sentiment",
      "Guardrails and approvals",
      "Macros",
      "Visual automation workflows",
      "SLA policies",
      "Office hours",
      "AI budgets",
    ],
    href: productPath("ai"),
  },
  {
    id: "customers",
    title: "Customers",
    items: [
      "People and companies",
      "Custom attributes",
      "Segments",
      "Timeline",
      "Identity linking",
      "Lead merge",
      "Company import",
      "Blocking",
    ],
    href: "/docs",
  },
  {
    id: "reporting",
    title: "Reporting",
    items: [
      "Support reporting",
      "Reopen tracking",
      "Team workload",
      "Visitor analytics",
      "AI analytics",
      "CSAT surveys",
    ],
    href: "/docs",
  },
  {
    id: "self-service",
    title: "Self-service",
    items: [
      "Help center",
      "Translations",
      "Custom domain",
      "AI answers",
      "Status page",
      "Customer portal",
    ],
    href: productPath("help-center"),
  },
  {
    id: "feedback",
    title: "Feedback and roadmap",
    items: [
      "Feedback boards",
      "Voting",
      "Duplicate merge",
      "Demand scoring",
      "Public roadmap",
      "Changelog",
      "Subscriber notifications",
    ],
    href: productPath("feedback"),
  },
  {
    id: "projects",
    title: "Projects",
    items: [
      "Kanban boards",
      "List view",
      "Task relations",
      "Custom fields",
      "Time entries",
      "Calendar feed",
      "Imports",
      "Git sync",
    ],
    href: productPath("projects"),
  },
  {
    id: "security",
    title: "Security and control",
    items: [
      "Roles and permissions",
      "Scoped API keys",
      "SSO",
      "Audit log",
      "GDPR export and erasure",
      "Retention policies",
      "Workspace isolation",
      "Self-hosting",
    ],
    href: "/security",
  },
];
