// Static sample data for the homepage mocks. Display only; nothing here is fetched.
export const conversations = [
  {
    name: "Maya Chen",
    channel: "Chat",
    preview: "Can I export all my data before renewing?",
    time: "2m",
    unread: true,
  },
  {
    name: "Oskar Lind",
    channel: "Email",
    preview: "Invoice for November shows two seats",
    time: "14m",
    unread: true,
  },
  {
    name: "#acme-support",
    channel: "Slack",
    preview: "SSO login loops after the update",
    time: "1h",
    unread: false,
  },
  {
    name: "issue #412",
    channel: "GitHub",
    preview: "Webhook retries stop after 3 attempts",
    time: "3h",
    unread: false,
  },
];

export const thread = [
  {
    from: "customer",
    text: "Hi! Can I export all my data before renewing? We need a copy for our records.",
  },
  {
    from: "note",
    text: "Private note · Priya: they're on the annual plan, renewal on Dec 12.",
  },
];

export const draft =
  "Yes. Go to Settings → Data and choose Export. You'll get a ZIP with every conversation, contact and article within a few minutes.";

export const assistantChat = [
  { from: "customer", text: "How do I add a teammate to my workspace?" },
  {
    from: "assistant",
    text: "Open Settings → Members and choose Invite. They'll get an email link that expires in 7 days.",
  },
];

export const sources = ["Inviting members", "Roles and permissions"];

export const collections = [
  { title: "Getting started", count: 12 },
  { title: "Billing", count: 8 },
  { title: "Integrations", count: 21 },
  { title: "Security", count: 9 },
];

export const roadmap = [
  {
    column: "Planned",
    posts: [
      { title: "Dark mode for the widget", votes: 128 },
      { title: "Bulk export to CSV", votes: 64 },
    ],
  },
  {
    column: "In progress",
    posts: [
      { title: "Calendar sync", votes: 212 },
      { title: "Custom ticket fields", votes: 97 },
    ],
  },
  { column: "Shipped", posts: [{ title: "SAML sign-in", votes: 301 }] },
];

export const statusComponents = [
  { name: "Web app", state: "Operational" },
  { name: "API", state: "Operational" },
  { name: "Email delivery", state: "Operational" },
  { name: "Database", state: "Maintenance" },
];

export const changelog = [
  {
    date: "Nov 28",
    title: "SAML sign-in",
    category: "New",
    body: "Sign in with your identity provider.",
    notified: "301 voters notified",
  },
  {
    date: "Nov 14",
    title: "Faster board loading",
    category: "Improved",
    body: "Large boards open in half the time.",
    notified: "",
  },
];
