// Product pages (/product/[slug]) and the /features index.
// `capabilities` have a screen in the web app or widget; `api` ones exist only as REST endpoints.
// Check apps/web/src/quills/pages before moving anything from `api` to `capabilities`.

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
  api: string[];
  faq: { question: string; answer: string }[];
};

export const productPages: ProductPage[] = [
  {
    slug: "inbox",
    name: "Inbox",
    title: "A shared inbox your whole team can work from",
    description:
      "Website chat, email, the customer portal and GitHub issues arrive in one queue with clear ownership.",
    metaDescription:
      "Shared support inbox for chat, email, portal and GitHub issues, with views, presence, AI summaries and tickets.",
    visual: "inbox",
    rows: [
      {
        title: "Views that match how you work",
        body: "Mine, unassigned, open and queue views, so everyone knows what to pick up next.",
      },
      {
        title: "No two people answering the same customer",
        body: "See who is viewing and replying, and get a warning before an internal note goes to a customer.",
      },
      {
        title: "Tickets for follow-through",
        body: "Customers open tickets from the portal, and your team tracks them in one list.",
      },
    ],
    capabilities: [
      "Inbox views",
      "Presence and reply warnings",
      "Private notes",
      "AI conversation summaries",
      "Ticket list",
      "Conversation topics",
      "Email channel setup",
      "Moderation settings",
      "Operator settings",
    ],
    api: [
      "Macros",
      "Bulk actions",
      "Merge conversations",
      "Ticket types and fields",
      "SLA policies",
      "Scheduled send",
    ],
    faq: [
      {
        question: "Which channels land in the inbox?",
        answer:
          "The messenger widget, email, the customer portal and GitHub issues. Anything else can come in through the API.",
      },
      {
        question: "Do customers see private notes?",
        answer:
          "No. Private notes are only visible to teammates, and the app warns you if a reply looks like it was meant as a note.",
      },
      {
        question: "Are macros and SLA policies available?",
        answer:
          "Yes, through the REST API. They don't have screens in the app yet.",
      },
    ],
  },
  {
    slug: "ai",
    name: "AI assistant",
    title: "An assistant that answers from your content and hands off cleanly",
    description:
      "It answers new widget conversations, passes the hard ones to your team, and learns from what it couldn't answer.",
    metaDescription:
      "AI assistant for customer support: answers widget conversations from your content, hands off with a note, flags knowledge gaps and spots feedback.",
    visual: "assistant",
    rows: [
      {
        title: "Grounded in your content",
        body: "Choose its sources: help center articles, feedback posts, changelog entries, your status page and documents uploaded through the API.",
      },
      {
        title: "Answers, then hands off",
        body: "It replies in the assistant's name and voice. When it can't help, it hands over with a private note.",
      },
      {
        title: "Gets better from its gaps",
        body: "Questions it couldn't answer wait for review. Answer once, approve, and it knows next time.",
      },
    ],
    capabilities: [
      "Knowledge sources",
      "Assistant name and voice",
      "Answer length",
      "Extra instructions",
      "Handoff with a private note",
      "Knowledge gaps to review",
      "Feedback spotted in conversations",
    ],
    api: [
      "Copilot questions about workspace data",
      "Document upload",
      "Workspace AI provider keys",
      "Guardrails and protected terms",
      "Action approvals",
      "AI spending budgets",
      "Usage analytics",
      "Website sources",
      "Connectors",
    ],
    faq: [
      {
        question: "Which AI model does it use?",
        answer:
          "Self-hosted instances use the provider set in their configuration. Cloud workspaces can add their own key through the API. AI stays off until a provider is set, and keys never leave the server.",
      },
      {
        question: "What happens when it can't answer?",
        answer:
          "It hands the conversation to your team with a private note, and the question shows up in the knowledge review list.",
      },
      {
        question: "Can I cap AI spending?",
        answer: "Yes, with budgets set through the REST API.",
      },
    ],
  },
  {
    slug: "help-center",
    name: "Help center",
    title: "A help center customers can find their own answers in",
    description:
      "A public knowledge base on your own domain, in every language you publish.",
    metaDescription:
      "Public help center with collections, a page per locale, redirects, custom domain and article suggestions, managed through the REST API.",
    visual: "help",
    rows: [
      {
        title: "Organised for browsing",
        body: "Collections and a page per locale, so customers read in their own language.",
      },
      {
        title: "Looks like your site",
        body: "Custom domain, branding and languages, set from your workspace settings.",
      },
      {
        title: "Answers before anyone asks",
        body: "Relevant articles appear as customers type, and the assistant answers from them.",
      },
    ],
    capabilities: [
      "Public help center",
      "Collections",
      "Pages per locale",
      "Search",
      "Custom domain",
      "Branding",
      "Article suggestions while typing",
      "AI knowledge source",
    ],
    api: [
      "Writing and editing articles",
      "Redirect rules",
      "Translations",
      "Freshness tracking",
      "Search insights",
      "Article ratings",
    ],
    faq: [
      {
        question: "How do I write articles?",
        answer:
          "Through the REST API today. There is no article editor in the app yet.",
      },
      {
        question: "Can I host it on my own domain?",
        answer: "Yes. Set a custom domain in your workspace settings.",
      },
    ],
  },
  {
    slug: "status",
    name: "Status page",
    title: "Tell customers what's happening before they ask",
    description:
      "A public status page in the same workspace as your inbox and help center.",
    metaDescription:
      "Public status page with current status, incident history, uptime and upcoming maintenance, managed through the REST API.",
    visual: "status",
    rows: [
      {
        title: "Current status at a glance",
        body: "Customers see what's working, what isn't, and what's planned.",
      },
      {
        title: "Incident history",
        body: "Every incident gets its own page with its updates, plus history and uptime.",
      },
      {
        title: "Planned maintenance",
        body: "Upcoming maintenance shows on the page before it starts.",
      },
    ],
    capabilities: [
      "Public status page",
      "Incident pages",
      "Incident history",
      "Uptime",
      "Upcoming maintenance",
    ],
    api: [
      "Components and groups",
      "Posting incidents",
      "Update templates",
      "Subscribers",
    ],
    faq: [
      {
        question: "How do I post an incident?",
        answer: "Through the REST API. The public page shows it straight away.",
      },
      {
        question: "Is it a separate product?",
        answer:
          "No. It lives in the same workspace as your inbox, help center and feedback boards.",
      },
    ],
  },
  {
    slug: "feedback",
    name: "Feedback boards",
    title: "Collect feedback where customers already talk to you",
    description:
      "Boards, votes and comments, with duplicates caught and feedback pulled out of support conversations.",
    metaDescription:
      "Feedback boards with voting, comments, triage, duplicate detection, insights, surveys and feedback detected in support conversations.",
    visual: "roadmap",
    rows: [
      {
        title: "Boards for every audience",
        body: "Boards with custom fields, votes and comments, shared publicly or kept private.",
      },
      {
        title: "One request, counted once",
        body: "A triage queue for new posts and duplicate detection that keeps votes together.",
      },
      {
        title: "Feedback from support",
        body: "Autopilot spots requests in conversations. Accept each one as a new post or a vote.",
      },
    ],
    capabilities: [
      "Boards",
      "Voting",
      "Comments",
      "Custom board fields",
      "Triage queue",
      "Duplicate detection",
      "Insights",
      "Surveys and CSAT",
      "AI title suggestions",
      "Automatic translation",
      "Post merges",
      "Demand scoring",
      "Moderation",
    ],
    api: [],
    faq: [
      {
        question: "Can a support conversation become a feedback post?",
        answer:
          "Yes. Autopilot suggests requests it finds in conversations, and a teammate accepts each as a post or a vote.",
      },
      {
        question: "Do you support surveys?",
        answer: "Yes, including CSAT surveys for customers.",
      },
    ],
  },
  {
    slug: "roadmap-changelog",
    name: "Roadmap & changelog",
    title: "Show what's next, then tell everyone it shipped",
    description:
      "A roadmap fed by feedback, and a changelog that notifies your subscribers.",
    metaDescription:
      "Roadmap fed by feedback posts and a changelog that notifies subscribers, linked to the project tasks behind each request.",
    visual: "changelog",
    rows: [
      {
        title: "A roadmap customers can follow",
        body: "Posts move through roadmap columns from planned to shipped.",
      },
      {
        title: "Linked to the real work",
        body: "Create or link a task in your project boards from any feedback post.",
      },
      {
        title: "Close the loop",
        body: "Publish a changelog entry and notify your subscribers.",
      },
    ],
    capabilities: [
      "Roadmap",
      "Changelog",
      "Changelog settings",
      "Subscriber notifications",
      "Tasks linked to posts",
    ],
    api: [
      "AI-drafted entries",
      "Changelog translations",
      "Engagement tracking",
      "Draft and ship releases",
    ],
    faq: [
      {
        question: "Who gets notified?",
        answer:
          "Changelog subscribers, when you choose to notify them for an entry.",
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
      "Plan and ship the work behind every request, linked back to the feedback that started it.",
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
    api: [],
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
      "Embeddable messenger widget with a JavaScript SDK and React hooks: chat, help search, feedback, surveys and verified user identity.",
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
      "Widget settings",
    ],
    api: [],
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

// /features: Chatwoot's grouping. `api` items exist only as REST endpoints today.
export const featureGroups: {
  id: string;
  title: string;
  items: string[];
  api?: string[];
  href: string;
}[] = [
  {
    id: "channels",
    title: "Channels",
    items: [
      "Messenger widget",
      "Email with your own domain",
      "Customer portal",
      "GitHub issues",
    ],
    api: ["Webhooks", "MCP server for AI agents"],
    href: productPath("widget"),
  },
  {
    id: "inbox",
    title: "Inbox",
    items: [
      "Inbox views",
      "Presence and reply warnings",
      "Private notes",
      "AI summaries",
      "Ticket list",
      "Topics",
    ],
    api: [
      "Macros",
      "Bulk actions",
      "Merge conversations",
      "SLA policies",
      "Scheduled send",
    ],
    href: productPath("inbox"),
  },
  {
    id: "ai",
    title: "AI",
    items: [
      "Answers in the widget",
      "Handoff with a note",
      "Knowledge sources",
      "Knowledge gaps to review",
      "Feedback spotted in conversations",
    ],
    api: [
      "Copilot questions",
      "Workspace AI provider keys",
      "Guardrails",
      "Action approvals",
      "Budgets",
      "Usage analytics",
      "Automation workflows",
    ],
    href: productPath("ai"),
  },
  {
    id: "customers",
    title: "Customers",
    items: ["Verified widget identity", "Customer portal accounts"],
    api: [
      "People and companies",
      "Custom attributes",
      "Segments",
      "Timeline",
      "Lead merge",
      "Company import",
    ],
    href: "/api-reference",
  },
  {
    id: "reporting",
    title: "Reporting",
    items: [
      "Feedback insights",
      "CSAT results",
      "Admin overview",
      "Inbox and request counts",
    ],
    api: [
      "Support reporting",
      "Reopen tracking",
      "Visitor analytics",
      "AI analytics",
    ],
    href: "/api-reference",
  },
  {
    id: "self-service",
    title: "Self-service",
    items: [
      "Help center",
      "Pages per locale",
      "Custom domain",
      "Status page",
      "Customer portal",
    ],
    api: ["Article editing", "Incident posting"],
    href: productPath("help-center"),
  },
  {
    id: "feedback",
    title: "Feedback and roadmap",
    items: [
      "Feedback boards",
      "Voting",
      "Triage queue",
      "Duplicate detection",
      "Roadmap",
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
      "API keys with expiry",
      "SSO",
      "Admin audit log (self-hosted)",
      "GDPR export and erasure",
      "Retention policies",
      "Row-level security for support data",
      "Self-hosting",
    ],
    href: "/security",
  },
];
