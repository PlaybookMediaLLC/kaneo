// Strings inside the marketing vignettes (REDESIGN_PLAN.md R4). Interface labels are copied
// from the product (apps/web/src/quills/i18n/en-US); people, companies and messages are the
// fictional fixtures that also appear in the product screenshots.

export type Visual =
  | "assistant-sources"
  | "assistant-answer"
  | "assistant-handoff"
  | "assistant-summary"
  | "knowledge-gaps"
  | "autopilot-signal"
  | "brand-widget"
  | "email-thread"
  | "github-issue"
  | "api-request"
  | "triage-queue"
  | "duplicate-pair"
  | "reply-guardrail"
  | "help-languages"
  | "help-domain"
  | "help-suggestions"
  | "help-knowledge"
  | "loop-conversation"
  | "loop-post"
  | "loop-roadmap"
  | "loop-task"
  | "loop-changelog"
  | "status-board";

const maya = { name: "Maya Lindqvist", initials: "ML" };
const alex = { name: "Alex Morgan", initials: "AM" };
const request = "Export feedback with comments";

export const vignette = {
  maya,
  alex,
  sources: {
    title: "Knowledge",
    items: [
      { kind: "Help article", label: "Inviting members" },
      { kind: "Feedback post", label: request },
      { kind: "Changelog", label: "SAML sign-in" },
      { kind: "Status page", label: "All systems operational" },
      { kind: "Document", label: "security-overview.pdf" },
    ],
    node: "Assistant",
    nodeNote: "Answers from what you publish",
  },
  answer: {
    question: "How do I add a teammate to my workspace?",
    reply:
      "Open Settings, then Team, and choose Invite. Your teammate gets an email with a link to join.",
    sources: ["Inviting members", "Roles and permissions"],
    callout: "Answered from 2 articles",
  },
  handoff: {
    question: "Can I get a refund for a seat I added by mistake?",
    reply:
      "I can't change billing, so I've passed this to the team. Someone will reply here.",
    note: "Internal note",
    noteBody:
      "Wants a refund for one seat added by mistake. Business plan, 48 seats.",
  },
  summary: {
    label: "AI summary",
    body: "Maya wants CSV exports to include comment threads for a monthly review. Alex linked the planned request and added her vote.",
    thread: [
      "Is there a way to include the comment threads in the export too?",
      "Exporting comments is already a request on our roadmap. I added your vote.",
    ],
  },
  flow: {
    question: "Customer question",
    // "{{name}} resolved this conversation" (inbox) and the widget's handoff line.
    outcomes: [
      "Assistant resolved this conversation",
      "Connecting you with the team…",
      "The AI could not answer",
    ],
    gap: ["Gap", "Draft ready", "Approved"],
  },
  gaps: {
    title: "The AI could not answer",
    tag: "Gap",
    items: [
      { question: "Can we export the audit log?", count: "4 conversations" },
      { question: "Is there a sandbox workspace?", count: "3 conversations" },
      { question: "Do you support SCIM?", count: "2 conversations" },
    ],
  },
  signal: {
    from: `From ${maya.name}`,
    quote: "Could the CSV export include comment threads too?",
    match: `Matches “${request}” · Features · 61 votes`,
    vote: "Add vote",
    accept: "Accept as new post",
  },
  channels: {
    items: [
      "Website chat",
      "Email",
      "Customer portal",
      "GitHub issues",
      "REST API",
    ],
    inbox: "Shared inbox",
  },
  widget: {
    company: "Larkspur Freight Co.",
    greeting: "Hi there 👋",
    subtitle: "How can we help?",
    placeholder: "Write a message…",
    actions: ["Search for help", "Submit a request"],
    callout: "Your colors and logo",
  },
  email: {
    subject: "Invoice for November shows two seats",
    channel: "Email",
    customer: { name: "Oskar Lind", initials: "OL" },
    message:
      "Hi, our November invoice lists two seats, but only one person uses the account.",
    reply:
      "Thanks Oskar, you're right. I removed the extra seat and sent a corrected invoice.",
    from: "Sent from help@yourcompany.com",
  },
  github: {
    repo: "yourorg/app",
    number: "#412",
    title: "Webhook retries stop after 3 attempts",
    label: "bug",
    author: "opened by @dkaplan",
    inbox: { tag: "GitHub", title: "Issue #412", age: "3h" },
  },
  api: [
    'curl -X POST "$API/quills/$WORKSPACE_ID/tickets" \\',
    '  -H "Authorization: Bearer $API_KEY" \\',
    '  -H "Content-Type: application/json" \\',
    '  -d \'{ "title": "Can I export my data?" }\'',
  ],
  triage: {
    title: "Triage",
    items: [
      {
        title: "Dark mode for the public portal",
        board: "Features",
        age: "2m",
      },
      {
        title: "Large CSV import stops without an error",
        board: "Bugs",
        age: "14m",
      },
      {
        title: "Microsoft Teams notifications",
        board: "Integrations",
        age: "1h",
      },
    ],
  },
  duplicate: {
    label: `Duplicate of “${request}”`,
    source: { title: "Include comments in the CSV export", votes: "12" },
    target: { title: request, votes: "61" },
    action: "Merge",
  },
  guardrail: {
    viewing: "2 teammates viewing",
    teammate: "RS",
    replying: "Rohan Shah is already replying here",
    placeholder: `Reply to ${maya.name}…`,
    note: "Internal note",
  },
  languages: {
    title: "Wie können wir helfen?",
    label: "Languages",
    codes: ["EN", "DE", "FR", "PT", "JA"],
    active: "DE",
    articles: [
      "Teammitglieder einladen",
      "Rollen und Berechtigungen",
      "Daten exportieren",
    ],
  },
  domain: {
    url: "help.harborfreight.example",
    company: "Larkspur Freight Co.",
    search: "Search the help center",
    collections: [
      { title: "Getting started", count: "8 articles" },
      { title: "Billing", count: "5 articles" },
    ],
  },
  knowledge: {
    title: "Knowledge",
    text: "The sources that the assistant uses to answer customers.",
    sources: [
      { label: "Help center articles", on: true },
      { label: "Feedback posts", on: true },
      { label: "Changelog entries", on: true },
      { label: "Status page", on: false },
      { label: "Documents", on: true },
    ],
  },
  suggestions: {
    draft: "How do I export my data",
    label: "These articles may answer your question",
    articles: ["Exporting your data", "Data retention and deletion"],
  },
  loop: {
    caption: `One request: “${request}”`,
    conversation: {
      message:
        "Could the CSV export include comment threads? We review them every month.",
      reply: "That's a request on our roadmap. I added your vote.",
    },
    post: {
      board: "Features",
      title: request,
      votes: "62",
      merged: "3 duplicates merged",
      voted: `${maya.name} voted`,
    },
    roadmap: {
      columns: ["Planned", "In progress", "Done"],
      cards: [
        ["Linear two-way sync", "Help articles in more languages"],
        [request],
        ["SAML sign-in"],
      ],
    },
    task: {
      project: "Platform",
      title: "Include comment threads in CSV export",
      status: "In progress",
      linked: `${request} · 62 votes`,
      sync: "When a linked task is done, set the status to Done",
    },
    changelog: {
      category: "Improvement",
      title: "CSV exports now include comment threads",
      notify: "Notify subscribers",
      followers: "Everyone following the request gets an email",
    },
  },
  status: {
    title: "System status",
    headline: "All systems operational",
    components: ["Web app", "API", "Chat widget", "Email delivery"],
    state: "Operational",
    history: "Incident history",
    incident: {
      title: "Delayed email delivery",
      state: "Resolved",
      date: "Nov 24",
    },
  },
};
