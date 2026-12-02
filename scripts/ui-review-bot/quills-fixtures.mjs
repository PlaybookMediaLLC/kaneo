// Fictional data for quills-screenshots.mjs, keyed by operation name (operationId without "Quills").
// Every person, company and message here is invented; profile photos are of people who do not exist.
import { avatar } from "./avatars.mjs";
export const date = "2026-11-24T15:30:00.000Z";
export const workspaceId = "ui-review-workspace";
export const workspaceName = "Fieldnote";
const now = Date.parse(date);
const ago = (minutes) => new Date(now - minutes * 60_000).toISOString();
const day = (days) => ago(days * 1440);

const agents = [
  ["agent-alex", "ui-review-user", "Alex Morgan"],
  ["agent-rohan", "user-rohan", "Rohan Shah"],
  ["agent-tom", "user-tom", "Tom Becker"],
];
const principals = agents.map(([id, userId, name]) => ({
  id,
  userId,
  name,
  avatarUrl: avatar(name),
  role: "admin",
  createdAt: day(200),
}));

const tag = (id, name, color) => ({ id, name, color });
const tags = {
  billing: tag("tag-billing", "Billing", "amber"),
  bug: tag("tag-bug", "Bug", "red"),
  sso: tag("tag-sso", "SSO", "violet"),
  api: tag("tag-api", "API", "blue"),
  feature: tag("tag-feature", "Feature request", "green"),
};

// [id, customer, email, subject, preview, minutes ago, assignee, unread, tags, priority]
const threads = [
  [
    "conv-1",
    "Maya Lindqvist",
    "maya@larkspurfreight.example",
    "Exported CSV is missing comments",
    "Thanks Alex, that helps. Until it ships, can we pull comments from the API and merge them ourselves?",
    4,
    "agent-alex",
    1,
    [tags.feature],
    "medium",
  ],
  [
    "conv-2",
    "Daniel Haddad",
    "daniel@pinecrest.example",
    "Invoice shows the wrong company address",
    "Our finance team needs the new address on the November invoice.",
    18,
    "agent-alex",
    2,
    [tags.billing],
    "high",
  ],
  [
    "conv-3",
    "Sofia Marchetti",
    "sofia@lumacare.example",
    "SAML sign-in loops back to the login page",
    "We set up Okta yesterday and every login returns to the start page.",
    42,
    null,
    1,
    [tags.sso, tags.bug],
    "urgent",
  ],
  [
    "conv-4",
    "Mei Watanabe",
    "mei@tidewater.example",
    "Rate limits for the public API",
    "What are the limits per token? We sync about 40k posts a night.",
    95,
    "agent-tom",
    0,
    [tags.api],
    "none",
  ],
  [
    "conv-5",
    "Ines Duarte",
    "ines@brightpath.example",
    "Help articles in Portuguese",
    "Most of our customers read Portuguese. Can the help center switch?",
    180,
    null,
    0,
    [tags.feature],
    "low",
  ],
  [
    "conv-6",
    "Liam O'Connell",
    "liam@quayside.example",
    "Widget does not open in Safari 18",
    "The launcher shows, but clicking it does nothing on Safari.",
    320,
    "agent-rohan",
    0,
    [tags.bug],
    "medium",
  ],
  [
    "conv-7",
    "Hannah Weiss",
    "hannah@ostara.example",
    "Seat-based billing per department",
    "Could each department get its own invoice under one account?",
    610,
    "agent-alex",
    0,
    [tags.billing],
    "none",
  ],
  [
    "conv-8",
    "Lukas Brandt",
    "lukas@cobaltworks.example",
    "Roadmap dates after daylight saving",
    "Two planned items moved by an hour after the clocks changed.",
    1500,
    null,
    0,
    [tags.bug],
    "low",
  ],
];
const conversation = ([
  id,
  name,
  email,
  subject,
  preview,
  minutes,
  assignee,
  unread,
  convTags,
  priority,
]) => ({
  id,
  status: "open",
  priority,
  channel: id === "conv-2" || id === "conv-7" ? "email" : "chat",
  source: id === "conv-2" || id === "conv-7" ? "email" : "widget",
  subject,
  lastMessagePreview: preview,
  lastMessageAt: ago(minutes),
  createdAt: ago(minutes + 90),
  updatedAt: ago(minutes),
  visitorPrincipalId: `visitor-${id}`,
  visitorName: name,
  visitorAvatarUrl: avatar(name),
  visitorEmail: email,
  isTest: false,
  forwardParseFailed: false,
  assignedAgentPrincipalId: assignee,
  assignedTeamId: null,
  unreadCount: unread,
  waitingSince: unread ? ago(minutes) : null,
  snoozedUntil: null,
  resolvedAt: null,
  archivedAt: null,
  endReason: null,
  endNote: null,
  spamReason: null,
  csatRating: null,
  agentLastReadAt: ago(minutes + 5),
  visitorLastReadAt: ago(minutes),
  tags: convTags,
});
const conversations = threads.map(conversation);

const message = (id, senderType, authorName, content, minutes, extra = {}) => ({
  id,
  conversationId: "conv-1",
  senderType,
  isInternal: false,
  authorPrincipalId:
    senderType === "agent"
      ? "agent-alex"
      : senderType === "visitor"
        ? "visitor-conv-1"
        : null,
  authorName,
  content,
  systemKind: null,
  systemActorPrincipalId: null,
  emailAuth: null,
  widgetMetadata: null,
  embeds: [],
  attachments: [],
  reactions: [],
  flaggedAt: null,
  sendStatus: "sent",
  scheduledSendAt: null,
  createdAt: ago(minutes),
  editedAt: null,
  redactedAt: null,
  redactedByPrincipalId: null,
  redactedByName: null,
  redactionReason: null,
  ...extra,
});
const messages = [
  message(
    "msg-1",
    "visitor",
    "Maya Lindqvist",
    "Hi! When I export feedback to CSV, the file has every request and its votes, but none of the comments. We review requests in a spreadsheet each month and the comments are where the context is.",
    64,
  ),
  message(
    "msg-2",
    "agent",
    "Alex Morgan",
    "Hi Maya, thanks for the detail. The CSV export covers requests, votes, status and tags today. Comments are not part of it yet, so you are not missing a setting.",
    48,
  ),
  message(
    "msg-3",
    "agent",
    "Alex Morgan",
    'Exporting comments is already a request on our roadmap: "Export feedback with comments". I added your vote and linked this conversation, so you will hear from us when it ships.',
    46,
    {
      isInternal: false,
    },
  ),
  message(
    "msg-4",
    "agent",
    "Alex Morgan",
    'Linked to the request "Export feedback with comments" (planned, 61 votes). Larkspur Freight is on the Business plan.',
    45,
    {
      isInternal: true,
    },
  ),
  message(
    "msg-5",
    "visitor",
    "Maya Lindqvist",
    "Thanks Alex, that helps. Until it ships, can we pull comments from the API and merge them ourselves?",
    4,
  ),
].reverse(); // The API lists the newest message first.

const status = (id, name, slug, color, category, position, showOnRoadmap) => ({
  id,
  name,
  slug,
  color,
  category,
  position,
  showOnRoadmap,
  isDefault: position === 0,
  createdAt: day(300),
});
const statuses = [
  status("status-open", "Open", "open", "blue", "active", 0, true),
  status(
    "status-review",
    "Under review",
    "under-review",
    "amber",
    "active",
    1,
    true,
  ),
  status("status-planned", "Planned", "planned", "violet", "active", 2, true),
  status(
    "status-progress",
    "In progress",
    "in-progress",
    "orange",
    "active",
    3,
    true,
  ),
  status("status-done", "Shipped", "shipped", "green", "complete", 4, false),
];
const access = {
  view: "anonymous",
  vote: "authenticated",
  comment: "authenticated",
  submit: "authenticated",
  segments: { view: [], vote: [], comment: [], submit: [] },
  moderation: {
    anonPosts: "inherit",
    signedPosts: "inherit",
    comments: "inherit",
  },
};
const boards = [
  ["board-features", "Features", "features"],
  ["board-bugs", "Bugs", "bugs"],
  ["board-integrations", "Integrations", "integrations"],
].map(([id, name, slug]) => ({
  id,
  name,
  slug,
  description: null,
  access,
  visibleSegmentIds: null,
  createdAt: day(300),
  updatedAt: day(10),
  postCount: 12,
}));
const authors = [
  "Maya Lindqvist",
  "Daniel Haddad",
  "Sofia Marchetti",
  "Mei Watanabe",
  "Ines Duarte",
  "Liam O'Connell",
  "Hannah Weiss",
  "Lukas Brandt",
  "Chloe Dubois",
  "Mateo Rossi",
];
// [title, status, board, votes, comments, tag]
const postRows = [
  [
    "Dark mode for the public portal",
    "status-open",
    "board-features",
    86,
    14,
    "UI / UX",
  ],
  [
    "Show estimated reading time on articles",
    "status-open",
    "board-features",
    41,
    3,
    "Help center",
  ],
  [
    "Large CSV import stops without an error",
    "status-open",
    "board-bugs",
    37,
    6,
    "Bugs",
  ],
  [
    "Keep search text after opening a request",
    "status-open",
    "board-bugs",
    22,
    4,
    "Bugs",
  ],
  [
    "Microsoft Teams notifications",
    "status-open",
    "board-integrations",
    58,
    9,
    "Integrations",
  ],
  [
    "Better mobile board navigation",
    "status-review",
    "board-features",
    108,
    10,
    "UI / UX",
  ],
  [
    "Drag files into the feedback editor",
    "status-review",
    "board-features",
    64,
    8,
    "UI / UX",
  ],
  [
    "Pinned reply shows twice in the thread",
    "status-review",
    "board-bugs",
    19,
    5,
    "Bugs",
  ],
  [
    "Salesforce account sync",
    "status-review",
    "board-integrations",
    73,
    12,
    "Integrations",
  ],
  [
    "Export feedback with comments",
    "status-planned",
    "board-features",
    61,
    11,
    "Reporting",
  ],
  [
    "Linear two-way sync",
    "status-planned",
    "board-integrations",
    144,
    28,
    "Integrations",
  ],
  [
    "Help articles in more languages",
    "status-planned",
    "board-features",
    92,
    17,
    "Help center",
  ],
  [
    "Roadmap dates shift after daylight saving",
    "status-planned",
    "board-bugs",
    15,
    3,
    "Bugs",
  ],
  [
    "Single sign-on with SAML",
    "status-progress",
    "board-features",
    131,
    22,
    "Security",
  ],
  [
    "AI answers from help articles",
    "status-progress",
    "board-features",
    118,
    19,
    "AI",
  ],
  [
    "Slack thread replies",
    "status-progress",
    "board-integrations",
    77,
    9,
    "Integrations",
  ],
  ["Faster inbox search", "status-progress", "board-features", 49, 6, "Inbox"],
];
const tagColors = {
  "UI / UX": "amber",
  Bugs: "red",
  Integrations: "blue",
  Reporting: "gray",
  "Help center": "green",
  Security: "violet",
  AI: "pink",
  Inbox: "cyan",
};
const posts = postRows.map(
  ([title, statusId, boardId, voteCount, commentCount, tagName], i) => ({
    id: `post-${i + 1}`,
    boardId,
    title,
    content: `${title}.`,
    statusId,
    principalId: `customer-${i}`,
    authorName: authors[i % authors.length],
    authorAvatarUrl: avatar(authors[i % authors.length]),
    ownerPrincipalId: agents[i % agents.length][0],
    voteCount,
    commentCount,
    pinnedCommentId: null,
    isCommentsLocked: false,
    isHidden: false,
    moderationState: "published",
    canonicalPostId: null,
    eta: null,
    createdAt: day(8 + i * 6),
    updatedAt: day(1 + i),
    deletedAt: null,
    tags: [tag(`tag-${i}`, tagName, tagColors[tagName])],
    customFields: [],
    score: {
      reach: null,
      impact: null,
      confidence: null,
      effort: null,
      rice: null,
    },
    factorValues: [],
    demand: {
      voters: voteCount,
      companies: Math.round(voteCount / 3),
      mrrCents: null,
      importance: { nice: 0, important: 0, critical: 0 },
    },
    teamScore: null,
  }),
);

const signal = (
  id,
  sourceId,
  title,
  customer,
  excerpt,
  suggestedTitle,
  matched,
  minutes,
) => ({
  id,
  status: "pending",
  source: { type: "conversation", id: sourceId, title, number: null },
  customer: { principalId: `visitor-${sourceId}`, displayName: customer },
  excerpt,
  suggestedTitle,
  matchedPost: matched && {
    id: matched[0],
    title: matched[1],
    voteCount: matched[2],
    boardName: matched[3],
    statusName: matched[4],
  },
  resultingPost: null,
  createdAt: ago(minutes),
  decidedAt: null,
});
const signals = [
  signal(
    "signal-1",
    "conv-1",
    "Exported CSV is missing comments",
    "Maya Lindqvist",
    "Is there a way to include the comment threads in the export too? We review requests in a spreadsheet each month.",
    "Export feedback with comments",
    ["post-10", "Export feedback with comments", 61, "Features", "Planned"],
    4,
  ),
  signal(
    "signal-2",
    "conv-3",
    "SAML sign-in loops back to the login page",
    "Sofia Marchetti",
    "Our security team requires single sign-on before we roll out to 300 people.",
    "Single sign-on with SAML",
    ["post-14", "Single sign-on with SAML", 131, "Features", "In progress"],
    42,
  ),
  signal(
    "signal-3",
    "conv-5",
    "Help articles in Portuguese",
    "Ines Duarte",
    "Most of our customers read Portuguese. Can the help center show articles in their language?",
    "Help articles in more languages",
    ["post-12", "Help articles in more languages", 92, "Features", "Planned"],
    180,
  ),
  signal(
    "signal-4",
    "conv-7",
    "Seat-based billing per department",
    "Hannah Weiss",
    "Could each department get its own invoice under one account? Finance wants to split the cost.",
    "Separate invoices per department",
    null,
    610,
  ),
  signal(
    "signal-5",
    "conv-8",
    "Roadmap dates after daylight saving",
    "Lukas Brandt",
    "Two planned items moved by an hour after the clocks changed last weekend.",
    "Roadmap dates shift after daylight saving",
    [
      "post-13",
      "Roadmap dates shift after daylight saving",
      15,
      "Bugs",
      "Planned",
    ],
    1500,
  ),
  signal(
    "signal-6",
    "conv-4",
    "Rate limits for the public API",
    "Mei Watanabe",
    "A webhook when a request changes status would save us polling the API every few minutes.",
    "Webhook for status changes",
    null,
    95,
  ),
];

const helpCategories = [
  [
    "Getting started",
    "Set up your workspace and invite your team in a few minutes.",
    8,
  ],
  [
    "Inbox and conversations",
    "Answer customers from chat and email in one shared inbox.",
    12,
  ],
  [
    "AI assistant",
    "Let the assistant answer from your help center and hand off to people.",
    7,
  ],
  [
    "Feedback and roadmap",
    "Collect requests, merge duplicates and share what is planned.",
    10,
  ],
  [
    "Help center",
    "Write articles, organize collections and publish in any language.",
    9,
  ],
  [
    "Billing and plans",
    "Invoices, seats, plan changes and payment methods.",
    6,
  ],
].map(([name, description, articleCount], i) => {
  const slug = name.toLowerCase().replace(/[^a-z]+/g, "-");
  return {
    id: `hc-cat-${i + 1}`,
    urlId: i + 1,
    slug,
    name,
    description,
    icon: null,
    parentId: null,
    articleCount,
    path: `/hc/en/collections/${i + 1}-${slug}`,
    updatedAt: day(i + 2),
  };
});
const helpTitles = [
  [
    "Create your workspace",
    "Invite your team",
    "Install the chat widget on your site",
    "Connect your support email address",
  ],
  [
    "Assign and snooze conversations",
    "Use saved replies",
    "Add internal notes and mentions",
    "Set office hours and away replies",
  ],
  [
    "Turn on the AI assistant",
    "Choose what the AI assistant can answer",
    "Hand a conversation to your team",
    "Review suggested articles",
  ],
  [
    "Create a feedback board",
    "Merge duplicate feedback requests",
    "Publish your roadmap",
    "Close the loop with a changelog",
  ],
  [
    "Write and publish an article",
    "Organize articles into collections",
    "Translate your help center",
  ],
  [
    "Change your plan or number of seats",
    "Download invoices",
    "Update your billing address",
  ],
];
const popular = [
  ["Install the chat widget on your site", 0],
  ["Connect your support email address", 1],
  ["Choose what the AI assistant can answer", 2],
  ["Merge duplicate feedback requests", 3],
  ["Publish your roadmap", 3],
  ["Change your plan or number of seats", 5],
].map(([title, category], i) => {
  const slug = title.toLowerCase().replace(/[^a-z]+/g, "-");
  const c = helpCategories[category];
  return {
    id: `hc-article-${i + 1}`,
    urlId: 100 + i,
    slug,
    title,
    description: null,
    path: `/hc/en/articles/${100 + i}-${slug}`,
    publishedAt: day(20 + i),
    updatedAt: day(3 + i),
    author: {
      name: agents[i % agents.length][2],
      avatarUrl: avatar(agents[i % agents.length][2]),
    },
    category: { id: c.id, urlId: c.urlId, slug: c.slug, name: c.name },
  };
});

const category = (id, name, color) => ({ id, name, color });
const changelog = [
  [
    "Single sign-on with SAML",
    2,
    [category("cl-new", "New", "green")],
    "Sign in with Okta, Microsoft Entra ID or any SAML 2.0 provider. Admins can require SSO for everyone on the workspace and add people automatically the first time they sign in.\n\nOpen **Settings → Login** to connect your provider.",
    [["post-14", "Single sign-on with SAML", 131]],
    38,
    [
      ["🎉", 24],
      ["❤️", 11],
    ],
    true,
  ],
  [
    "AI answers from your help articles",
    9,
    [category("cl-new", "New", "green"), category("cl-ai", "AI", "violet")],
    "The assistant now answers customers in the chat widget from your published help articles. When it cannot help, it hands the conversation to your team with a short summary, so nobody asks the customer to repeat themselves.",
    [["post-15", "AI answers from help articles", 118]],
    29,
    [
      ["🎉", 31],
      ["🚀", 9],
    ],
    false,
  ],
  [
    "Faster inbox search",
    16,
    [category("cl-improved", "Improved", "blue")],
    "Search now returns results as you type, matches partial words and looks inside internal notes. Filters for tag, assignee and channel stay applied while you search.",
    [["post-17", "Faster inbox search", 49]],
    12,
    [["👍", 18]],
    false,
  ],
  [
    "Fixed: roadmap dates after daylight saving",
    23,
    [category("cl-fixed", "Fixed", "amber")],
    "Planned dates no longer move by an hour when clocks change. Dates you set are now stored as calendar days.",
    [],
    0,
    [["👍", 7]],
    false,
  ],
].map(
  (
    [
      title,
      days,
      categories,
      content,
      linked,
      requesterCount,
      reactions,
      unread,
    ],
    i,
  ) => ({
    id: `changelog-${i + 1}`,
    title,
    content,
    locale: "en",
    publishedAt: day(days),
    author: {
      name: agents[i % agents.length][2],
      avatarUrl: avatar(agents[i % agents.length][2]),
    },
    categories,
    linkedPosts: linked.map(([id, postTitle, voteCount]) => ({
      id,
      title: postTitle,
      voteCount,
      stage: "shipped",
    })),
    requesterCount,
    reactions: reactions.map(([emoji, count]) => ({
      emoji,
      count,
      reacted: false,
    })),
    unread,
  }),
);

const components = [
  ["Web app", "comp-app"],
  ["API", "comp-api"],
  ["Chat widget", "comp-widget"],
  ["Email delivery", "comp-email"],
  ["Help center", "comp-hc"],
  ["Integrations", "comp-integrations"],
].map(([name, id]) => ({
  id,
  name,
  description: null,
  status: "operational",
  showUptime: true,
}));
const uptimeDays = Array.from({ length: 90 }, (_, i) =>
  new Date(now - (89 - i) * 86_400_000).toISOString().slice(0, 10),
);
const uptime = components.map(({ id }) => ({
  componentId: id,
  days: uptimeDays.map((d, i) => {
    const dip =
      (id === "comp-email" && i === 71) || (id === "comp-api" && i === 38);
    return {
      date: d,
      worstStatus: dip ? "degraded_performance" : "operational",
      uptimePct: dip ? 99.2 : 100,
    };
  }),
}));
const pastIncident = {
  id: "incident-1",
  kind: "incident",
  title: "Delayed email notifications",
  status: "resolved",
  impact: "minor",
  scheduledStartAt: null,
  scheduledEndAt: null,
  startedAt: day(18),
  resolvedAt: new Date(Date.parse(day(18)) + 47 * 60_000).toISOString(),
  affectedComponents: [
    {
      id: "comp-email",
      name: "Email delivery",
      componentStatus: "operational",
    },
  ],
  updates: [
    {
      id: "incident-1-u2",
      status: "resolved",
      body: "A backlog in our mail queue has cleared. All notifications are delivered.",
      createdAt: new Date(Date.parse(day(18)) + 47 * 60_000).toISOString(),
    },
    {
      id: "incident-1-u1",
      status: "investigating",
      body: "Some notification emails are arriving up to 20 minutes late. We are looking into it.",
      createdAt: day(18),
    },
  ],
};

export const data = {
  // Teammate app
  listPrincipals: { items: principals, nextOffset: null },
  getTeamCounts: {
    myConversations: 2,
    unassignedConversations: 3,
    openConversations: conversations.length,
    queueConversations: 4,
    openTickets: 5,
    pendingDuplicates: 3,
    pendingSignals: signals.length,
    postStatuses: statuses.map(({ id, name, color }, i) => ({
      id,
      name,
      color,
      count: postRows.filter((p) => p[1] === id).length || 24 - i,
    })),
  },
  listConversationViews: { items: [] },
  listConversations: { items: conversations, nextCursor: null, hasMore: false },
  getConversation: ({ params }) => ({
    ...conversations.find((c) => c.id === params.conversationId),
    attributes: [
      {
        key: "company",
        value: "Larkspur Freight Co.",
        source: "widget",
        at: day(40),
      },
      { key: "plan", value: "Business", source: "widget", at: day(40) },
      { key: "seats", value: 48, source: "widget", at: day(40) },
    ],
    translation: { enabled: false, detectedLanguage: "en", dismissedAt: null },
    summary:
      "Maya wants CSV exports to include comment threads for a monthly review. Alex linked the planned request and added her vote. She now asks about pulling comments from the API.",
    summaryUpdatedAt: ago(4),
    csatComment: null,
  }),
  listConversationViewers: { viewers: [] },
  listConversationAttributes: {
    items: [
      ["company", "Company", "text"],
      ["plan", "Plan", "text"],
      ["seats", "Seats", "number"],
    ].map(([key, label, fieldType]) => ({
      id: `attr-${key}`,
      key,
      label,
      description: null,
      fieldType,
      options: null,
      requiredToClose: false,
      sourceHint: null,
      aiDetect: false,
      detectOnClose: false,
      archivedAt: null,
      createdAt: day(100),
      updatedAt: day(100),
    })),
  },
  getUser: ({ params }) => {
    const c =
      conversations.find(
        (item) => item.visitorPrincipalId === params.principalId,
      ) ?? conversations[0];
    return {
      principalId: params.principalId,
      userId: `user-${c.id}`,
      name: c.visitorName,
      email: c.visitorEmail,
      contactEmail: null,
      image: avatar(c.visitorName),
      emailVerified: true,
      isLead: false,
      country: "SE",
      locale: "en",
      externalId: null,
      attributes: [],
      companyId: null,
      blockedAt: null,
      joinedAt: day(210),
      postCount: 6,
      commentCount: 14,
      voteCount: 23,
      segments: [],
      tags: [],
    };
  },
  listConversationMessages: {
    items: messages,
    nextCursor: null,
    hasMore: false,
  },
  listConversationTags: { items: Object.values(tags) },
  listFeedbackSignals: { items: signals, nextOffset: null },
  listStatuses: { statuses, nextOffset: null },
  listBoards: { items: boards, nextOffset: null },
  listPosts: ({ query }) => {
    const ids = query.getAll("statusIds").flatMap((value) => value.split(","));
    const items = posts.filter((p) => !ids.length || ids.includes(p.statusId));
    return { items, nextCursor: null, hasMore: false };
  },
  getPostFilterCounts: {
    statuses: statuses.map(({ id }) => ({
      id,
      count:
        id === "status-done"
          ? 40
          : posts.filter((p) => p.statusId === id).length,
    })),
    boards: boards.map(({ id }) => ({
      id,
      count: posts.filter((p) => p.boardId === id).length,
    })),
    tags: [],
    deleted: 0,
  },

  // Customer portal
  getPublicPortalConfig: {
    name: "Fieldnote",
    features: {
      allowAnonymous: true,
      allowEditAfterEngagement: false,
      allowDeleteAfterEngagement: false,
      showPublicEditHistory: false,
      ai: true,
    },
    portalAccess: { isPrivate: false },
    nav: {
      tabs: {
        feedback: true,
        roadmap: true,
        changelog: true,
        help: true,
        support: true,
        status: true,
      },
      links: [],
    },
    branding: {
      logoUrl: null,
      theme: {
        themeMode: "light",
        light: {
          primary: "oklch(0.55 0.2 260)",
          primaryForeground: "oklch(1 0 0)",
        },
        dark: {},
      },
      headerDisplayMode: "name",
      headerDisplayName: "Fieldnote",
    },
  },
  evaluateMyPortalAccess: {
    granted: true,
    reason: "public",
    signIn: { mode: "account", ssoUrl: null },
  },
  getPublicHelpCenter: {
    locale: "en",
    locales: ["en"],
    homepageTitle: "How can we help?",
    homepageDescription: "Search the Fieldnote help center or browse by topic",
    searchPlaceholder: "Search articles",
    headerLinks: [],
    seo: {
      metaDescription: "Fieldnote help center",
      indexable: true,
      structuredDataEnabled: true,
    },
    categories: helpCategories,
    popular,
  },
  listPublicHelpCenterCategoryArticles: ({ params }) => {
    const c = helpCategories.find((item) => item.id === params.categoryId);
    return {
      articles: helpTitles[c.urlId - 1].map((title, i) => {
        const slug = title.toLowerCase().replace(/[^a-z]+/g, "-");
        return {
          id: `${c.id}-article-${i}`,
          urlId: c.urlId * 100 + i,
          slug,
          title,
          description: null,
          path: `/hc/en/articles/${c.urlId * 100 + i}-${slug}`,
          publishedAt: day(30 + i),
          updatedAt: day(2 + i),
          author: {
            name: agents[i % agents.length][2],
            avatarUrl: avatar(agents[i % agents.length][2]),
          },
          category: { id: c.id, urlId: c.urlId, slug: c.slug, name: c.name },
        };
      }),
    };
  },
  listPortalChangelog: { entries: changelog, nextOffset: null },
  listPortalVotedPosts: { postIds: ["post-14"] },
  getPublicStatusPage: {
    pageDescription: null,
    topLevelStatus: "operational",
    activeIncidentCount: 0,
    groups: [],
    ungroupedComponents: components,
    activeIncidents: [],
    upcomingMaintenance: [],
    recentIncidents: [
      { date: day(18).slice(0, 10), incidents: [pastIncident] },
    ],
    recentWindow: { start: day(89), days: 90 },
    uptime,
  },
  getPublicStatusUptime: { series: uptime },
  listPublicStatusHistory: { items: [pastIncident], nextCursor: null },
};
