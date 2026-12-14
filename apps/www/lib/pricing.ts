// The one source for plans, prices, limits and what each tier includes. The pricing page,
// the homepage teaser, comparison pages, llms.txt and JSON-LD read from here.
//
// Owner decisions (2026-12-01): four tiers shaped like Chatbase's, priced well below it ($10 /
// $40 / $120 a month against $40 / $150 / $500, after a 60% cut from $29 / $99 / $299), 20% off
// yearly, Enterprise custom. Each
// tier includes AI replies that albus pays for; bring-your-own-key replies are unlimited.
// Every row names a shipped feature (REDESIGN_PLAN.md §2); which tier gets it is pricing.
// The app must offer these plans at checkout and meter AI replies before this goes live.

export type TierId = "starter" | "growth" | "business" | "enterprise";
export type Interval = "monthly" | "annual";

export type Tier = {
  id: TierId;
  name: string;
  tagline: string;
  bestFor: string;
  /** Per month; null for custom pricing. */
  price: { monthly: number; annual: number } | null;
  aiReplies: string;
  members: string;
  /** "Everything in X, plus" on the card. */
  inherits?: string;
  highlights: string[];
  cta: { label: string; href?: string };
  recommended?: boolean;
};

export const yearlyDiscount = "20% off";

/** Whole dollars with a thousands separator, as in $2,868. */
export const usd = (amount: number) => `$${amount.toLocaleString("en-US")}`;
export const trial = "14-day free trial, no credit card required";

export const tiers: Tier[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "For a small team answering its first customers.",
    bestFor: "One or two people running support",
    price: { monthly: 10, annual: 8 },
    aiReplies: "1,000",
    members: "2 members",
    highlights: [
      "1,000 AI replies a month",
      "2 members",
      "Inbox for chat, email, portal and GitHub",
      "Help center and status page",
      "Feedback boards, roadmap and changelog",
      "Project boards",
      "Core reporting",
    ],
    cta: { label: "Start 14-day trial" },
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "For support teams that want the whole loop.",
    bestFor: "Teams of any size closing the feedback loop",
    price: { monthly: 40, annual: 32 },
    aiReplies: "5,000",
    members: "Unlimited members",
    inherits: "Starter",
    highlights: [
      "5,000 AI replies a month",
      "Unlimited members, no seat fees",
      "Copilot drafts, summaries and knowledge gaps",
      "Autopilot finds requests in conversations",
      "All integrations, REST API, webhooks and MCP",
      "Help center on your own domain",
      "No albus branding",
    ],
    cta: { label: "Start 14-day trial" },
    recommended: true,
  },
  {
    id: "business",
    name: "Business",
    tagline: "For teams with a growing customer base.",
    bestFor: "Busy teams that need automation and reporting",
    price: { monthly: 120, annual: 96 },
    aiReplies: "20,000",
    members: "Unlimited members",
    inherits: "Growth",
    highlights: [
      "20,000 AI replies a month",
      "Macros, SLA policies and automation workflows",
      "AI actions that wait for approval, AI budgets",
      "Advanced, visitor and AI analytics",
      "Multiple brands",
      "Retention policies",
      "Priority support",
    ],
    cta: { label: "Start 14-day trial" },
  },
  {
    id: "enterprise",
    name: "Enterprise",
    tagline: "For companies that need their own instance.",
    bestFor: "Organizations with security and data residency needs",
    price: null,
    aiReplies: "Custom",
    members: "Unlimited members",
    inherits: "Business",
    highlights: [
      "Custom AI reply volume",
      "A dedicated instance with its own database",
      "Hosted in the EU",
      "Single sign-on with your identity provider",
      "Your own domain",
      "Daily backups with restore tests",
      "A direct line to the team",
    ],
    cta: { label: "Talk to us", href: "/demo" },
  },
];

/** A cell: true (included), false (not included) or a short value. */
export type Cell = boolean | string;
export type Row = {
  feature: string;
  note?: string;
  values: [Cell, Cell, Cell, Cell];
};
export type Group = { id: string; title: string; rows: Row[] };

const all: [Cell, Cell, Cell, Cell] = [true, true, true, true];
const growthUp: [Cell, Cell, Cell, Cell] = [false, true, true, true];
const businessUp: [Cell, Cell, Cell, Cell] = [false, false, true, true];
const enterpriseOnly: [Cell, Cell, Cell, Cell] = [false, false, false, true];

export const comparison: Group[] = [
  {
    id: "usage",
    title: "Usage and limits",
    rows: [
      {
        feature: "AI replies included each month",
        note: "Answers in the widget, copilot drafts and summaries",
        values: ["1,000", "5,000", "20,000", "Custom"],
      },
      {
        feature: "Extra AI replies",
        values: ["$10 per 1,000", "$10 per 1,000", "$10 per 1,000", "Custom"],
      },
      {
        feature: "Bring your own OpenAI, Anthropic, or OpenRouter key",
        note: "Configure in Admin UI or REST API — replies on your key are unlimited and not counted",
        values: all,
      },
      {
        feature: "Members",
        values: [
          "2 ($4 per extra member)",
          "Unlimited",
          "Unlimited",
          "Unlimited",
        ],
      },
      { feature: "Seat fees", values: ["None", "None", "None", "None"] },
      { feature: "Brands", values: ["1", "1", "Multiple", "Multiple"] },
      {
        feature: "Help center languages",
        values: ["Unlimited", "Unlimited", "Unlimited", "Unlimited"],
      },
    ],
  },
  {
    id: "inbox",
    title: "Channels and inbox",
    rows: [
      { feature: "Website messenger widget and React SDK", values: all },
      { feature: "Email inbox with forwarding", values: all },
      { feature: "Your own sending domain with DKIM", values: growthUp },
      { feature: "Customer portal with sign-in and tickets", values: all },
      { feature: "GitHub issues as conversations", values: all },
      { feature: "Slack agent", values: growthUp },
      { feature: "Views for mine, unassigned, open and queue", values: all },
      { feature: "Assignment, teams and tags", values: all },
      { feature: "Private notes and collision warnings", values: all },
      { feature: "Tickets with types, statuses and fields", values: all },
      { feature: "Office hours and away replies", values: all },
      { feature: "Spam and IP blocking", values: all },
      {
        feature: "Macros",
        note: "Admin UI and REST API",
        values: businessUp,
      },
      {
        feature: "SLA policies",
        note: "Admin UI and REST API",
        values: businessUp,
      },
      {
        feature: "Automation workflows",
        note: "Visual DAG builder in Admin UI and REST API",
        values: businessUp,
      },
    ],
  },
  {
    id: "ai",
    title: "AI assistant",
    rows: [
      { feature: "AI answers in the messenger widget", values: all },
      {
        feature:
          "Learns from your help center, feedback posts, changelog and status page",
        values: all,
      },
      { feature: "Handoff to your team with a private note", values: all },
      { feature: "Assistant name, voice and answer length", values: all },
      { feature: "Documents and PDFs as knowledge", values: growthUp },
      { feature: "Knowledge gaps to review and fill", values: growthUp },
      { feature: "Copilot drafts and reply suggestions", values: growthUp },
      { feature: "Conversation and ticket summaries", values: growthUp },
      {
        feature: "Autopilot: feature requests found in conversations",
        values: growthUp,
      },
      { feature: "Guardrails and protected terms", values: growthUp },
      { feature: "Actions that wait for human approval", values: businessUp },
      { feature: "AI budgets and AI analytics", values: businessUp },
    ],
  },
  {
    id: "self-service",
    title: "Help center and status page",
    rows: [
      { feature: "Help center with collections", values: all },
      { feature: "A page per language", values: all },
      { feature: "Article feedback", values: all },
      { feature: "Articles suggested while customers write", values: all },
      { feature: "Help center on your own domain", values: growthUp },
      { feature: "Search insights and freshness tracking", values: businessUp },
      { feature: "Status page with incidents and maintenance", values: all },
      { feature: "Status page subscribers", values: all },
      {
        feature: "Remove “Powered by albus”",
        values: ["Add-on, $20 a month", true, true, true],
      },
    ],
  },
  {
    id: "feedback",
    title: "Feedback, roadmap and changelog",
    rows: [
      { feature: "Feedback boards with votes and comments", values: all },
      { feature: "Duplicate detection and merging", values: all },
      { feature: "Statuses, tags and custom fields", values: all },
      { feature: "Public roadmap", values: all },
      {
        feature: "Changelog that notifies subscribers and the people who asked",
        values: all,
      },
      { feature: "Surveys and CSAT emails", values: growthUp },
      { feature: "Demand scoring and feedback insights", values: businessUp },
    ],
  },
  {
    id: "projects",
    title: "Projects",
    rows: [
      { feature: "Boards, lists and Gantt timelines", values: all },
      { feature: "Link requests and conversations to tasks", values: all },
      { feature: "Custom fields and labels", values: all },
      { feature: "Time tracking", values: all },
    ],
  },
  {
    id: "integrations",
    title: "Integrations and developer platform",
    rows: [
      {
        feature:
          "Slack, Microsoft Teams, Discord, Mattermost and Telegram notifications",
        values: all,
      },
      { feature: "GitHub, GitLab and Gitea issue sync", values: all },
      {
        feature: "Import from Jira, Linear, Trello, Plane and PLANKA",
        values: all,
      },
      {
        feature: "Jira, Linear, Asana, ClickUp, monday.com, Notion and Trello",
        values: growthUp,
      },
      {
        feature: "HubSpot, Salesforce, Zendesk, Intercom and Freshdesk",
        values: growthUp,
      },
      { feature: "Stripe and Segment", values: growthUp },
      { feature: "Zapier, Make and n8n", values: growthUp },
      { feature: "REST API and API keys with expiry", values: growthUp },
      { feature: "Webhooks", values: growthUp },
      { feature: "MCP server for AI agents", values: growthUp },
    ],
  },
  {
    id: "reporting",
    title: "Reporting",
    rows: [
      {
        feature: "Support reporting: volume, response and reopens",
        values: all,
      },
      { feature: "Team reporting", values: growthUp },
      { feature: "Visitor analytics", values: businessUp },
      { feature: "AI analytics", values: businessUp },
    ],
  },
  {
    id: "security",
    title: "Security and admin",
    rows: [
      { feature: "Roles and permissions", values: all },
      {
        feature: "Sign in with email codes, Google, GitHub or Discord",
        values: all,
      },
      { feature: "GDPR export and erasure", values: all },
      { feature: "Message redaction", values: all },
      { feature: "Row-level security for support data", values: all },
      { feature: "Retention policies", values: businessUp },
      {
        feature: "Single sign-on with your identity provider",
        values: enterpriseOnly,
      },
      {
        feature: "Dedicated instance with its own database",
        values: enterpriseOnly,
      },
      { feature: "Hosted in the EU", values: enterpriseOnly },
      { feature: "Your own domain for the app", values: enterpriseOnly },
      { feature: "Daily backups with restore tests", values: enterpriseOnly },
    ],
  },
  {
    id: "support",
    title: "Support and billing",
    rows: [
      { feature: "Help center and documentation", values: all },
      {
        feature: "Support",
        values: ["Email", "Email", "Priority email", "Direct line to the team"],
      },
      { feature: "Help moving from your current tool", values: enterpriseOnly },
      {
        feature: "Monthly or yearly billing",
        values: ["Yes", "Yes", "Yes", "Custom contract"],
      },
      {
        feature: "14-day free trial, no credit card",
        values: [true, true, true, false],
      },
      {
        feature: "Cancel any time",
        values: [true, true, true, "Per contract"],
      },
    ],
  },
];

export const addOns = [
  {
    name: "Extra AI replies",
    price: "$10",
    unit: "per 1,000 replies",
    body: "Top up when a month runs busy. Extra replies don't expire.",
  },
  {
    name: "Extra members on Starter",
    price: "$4",
    unit: "per member a month",
    body: "Add a third or fourth person before you need Growth's unlimited seats.",
  },
  {
    name: "Remove “Powered by albus”",
    price: "$20",
    unit: "a month on Starter",
    body: "Take our name off the widget, help center and status page. Included from Growth.",
  },
  {
    name: "Your own model key",
    price: "$0",
    unit: "on every plan",
    body: "Connect your OpenAI, Anthropic, or OpenRouter key in the Admin UI or API and replies on it are unlimited and uncounted.",
  },
];

export const faq = [
  {
    question: "Is there a free trial?",
    answer:
      "Yes. Starter, Growth and Business start with a 14-day free trial, no credit card required. Enterprise starts with a conversation.",
  },
  {
    question: "What counts as an AI reply?",
    answer:
      "Each answer the assistant sends in customer channels, and each copilot draft or summary it writes for your team, uses one AI reply. Replies made with your own OpenAI, Anthropic, or OpenRouter key are not counted.",
  },
  {
    question: "What happens when I use all my AI replies?",
    answer:
      "Buy extra replies at $10 per 1,000, or connect your own model key. Until then the assistant passes new conversations to your team, so no customer is left without an answer.",
  },
  {
    question: "When do AI replies renew?",
    answer:
      "Included replies renew at the start of each billing month and don't roll over. Extra replies you buy don't expire.",
  },
  {
    question: "Do I pay per seat?",
    answer:
      "No. Starter includes two members, and extra members are $4 each a month. Growth, Business and Enterprise include unlimited members with no seat fees.",
  },
  {
    question: "How much do I save paying yearly?",
    answer:
      "20%. Starter is $8 a month billed yearly ($96), Growth $32 ($384) and Business $96 ($1,152).",
  },
  {
    question: "Can I change plans later?",
    answer:
      "Yes, move up or down whenever you need. Cancel any time and your plan stays active until the end of the billing period.",
  },
  {
    question: "What happens when the trial ends?",
    answer:
      "Your workspace and its data stay where they are. Creating and editing pause until you choose a plan, then you carry on where you left off.",
  },
  {
    question: "Who handles billing and taxes?",
    answer:
      "Payments are processed by Creem as merchant of record, and applicable taxes are handled where required.",
  },
  {
    question: "What does Enterprise include?",
    answer:
      "A dedicated instance with its own database, hosted in the EU and run by us, with your own domain, single sign-on with your identity provider, daily backups with restore tests, custom AI reply volume and a direct line to the team.",
  },
  {
    question: "How does albus pricing compare with Intercom and Zendesk?",
    answer:
      "Both charge per seat and add a fee for each AI resolution. albus includes AI replies in the plan and charges no seat fees from Growth up. The comparison pages show current prices for each tool.",
  },
];

/** Shown where a short price line is needed: the homepage, comparisons and llms.txt. */
export const priceSummary =
  "From $10 a month ($8 billed yearly), with AI replies included and no seat fees from Growth up";
