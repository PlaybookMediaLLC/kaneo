// The API reference page (Scalar) reads three things from here: the introduction, whose headings
// become sidebar entries; a description for each tag; and the sidebar groups. Scalar hides a tag
// that no group names, so withReferenceNavigation puts any undescribed tag into "Other".

export { referenceIntroduction } from "./openapi-reference-introduction";

const tag = (name: string, description: string) => ({ name, description });

/** Sidebar groups, in order, each with its tags and their descriptions. */
const groups: {
  name: string;
  tags: { name: string; description: string }[];
}[] = [
  {
    name: "Account and access",
    tags: [
      tag(
        "Authentication",
        "The current session, the device authorization page and OAuth ID tokens. Sign-in itself uses the account endpoints under /auth.",
      ),
      tag("User", "The signed-in user's profile, avatar and active sessions."),
      tag(
        "Workspaces",
        "List workspaces and their members, check your capabilities and project access, and map identity provider groups to roles.",
      ),
      tag(
        "Organization Management",
        "Workspace membership, invitations, roles and teams, served by the account endpoints under /auth/organization. Workspaces are called organizations there.",
      ),
      tag(
        "Invitations",
        "Workspace invitations waiting for the signed-in user.",
      ),
      tag("Notifications", "In-app notifications for the signed-in user."),
      tag(
        "Notification Preferences",
        "How the signed-in user is notified, overall and per workspace.",
      ),
    ],
  },
  {
    name: "Support",
    tags: [
      tag(
        "Conversations",
        "Customer conversations and their messages, tags, custom attributes and state.",
      ),
      tag("Tickets", "Tickets, with their statuses, types and stage labels."),
      tag(
        "Inbox and views",
        "The teammate inbox: queues and counts, saved views, macros (saved replies), workspace search and batched reads.",
      ),
      tag(
        "Inbox settings and channels",
        "Support settings: the email channel and sending domains, office hours, routing, away replies, spam filtering, CSAT surveys, SLA defaults and support reports.",
      ),
      tag(
        "Automation and SLAs",
        "Workflows that act on events automatically, their runs, and SLA policies.",
      ),
      tag(
        "Support notifications",
        "A teammate's support notifications, notification preferences and push devices.",
      ),
      tag(
        "Other support endpoints",
        "Support endpoints that no other group covers yet.",
      ),
    ],
  },
  {
    name: "AI",
    tags: [
      tag(
        "AI assistant",
        "The AI assistant: its knowledge, guidance, skills and connectors, suggested replies and drafts, and the actions it proposes for review.",
      ),
    ],
  },
  {
    name: "Self-service",
    tags: [
      tag(
        "Help center",
        "Help center articles and categories as teammates write and organize them, with translations, review dates, search synonyms and article feedback.",
      ),
      tag(
        "Status page",
        "The status page: components, groups, incidents, updates, templates and subscribers.",
      ),
    ],
  },
  {
    name: "Feedback and releases",
    tags: [
      tag(
        "Feedback boards",
        "Feedback boards and posts, with votes, comments, tags, statuses, moderation, merge suggestions, feedback signals and links to projects and tasks.",
      ),
      tag("Roadmaps", "Roadmaps, their columns and the posts on them."),
      tag(
        "Changelog and releases",
        "Changelog entries, their subscribers and engagement, and verified releases.",
      ),
    ],
  },
  {
    name: "Contacts",
    tags: [
      tag(
        "Contacts and companies",
        "Customers and companies, their custom attributes and tags, segments, and customer context from connected tools.",
      ),
      tag(
        "Teammates and teams",
        "Teammates as support shows them, support teams bound to workspace teams, and @-mention suggestions.",
      ),
    ],
  },
  {
    name: "Projects",
    tags: [
      tag(
        "Projects",
        "Create, update, reorder, archive, move and delete projects, with their backgrounds and public project pages.",
      ),
      tag(
        "Tasks",
        "Tasks on project boards: create, read, update, move, bulk edit, import and export, with attachments and descriptions.",
      ),
      tag("Columns", "The board columns of a project."),
      tag("Labels", "Labels on tasks and in workspaces."),
      tag("Comments", "Comments on tasks."),
      tag(
        "Activity",
        "Task and workspace activity, including comments in a task's activity feed.",
      ),
      tag("Time Entries", "Time tracked on tasks."),
      tag("Task Relations", "Links between two tasks, read from either side."),
      tag(
        "External Links",
        "Links from a task to outside resources, added by hand or by a connected integration.",
      ),
      tag(
        "Custom Fields",
        "Custom fields of a project and their values on tasks.",
      ),
      tag(
        "Workflow Rules",
        "Rules that move a task to a column when an integration event fires.",
      ),
      tag(
        "Search",
        "Search tasks, projects, workspaces, comments and activity in one workspace.",
      ),
      tag(
        "Calendar feeds",
        "iCalendar feeds of a project's scheduled tasks. The feed URL carries a secret token instead of a credential.",
      ),
      tag("Import", "Import projects from other tools in the background."),
    ],
  },
  {
    name: "Integrations",
    tags: [
      tag(
        "Integrations",
        "Connections from support to outside tools: setup, OAuth connection flows, provider credentials and sync with issue trackers.",
      ),
      tag(
        "Webhooks and apps",
        "Outgoing webhooks and their deliveries, the outbox event feed, and sidebar apps. App endpoints need an API key that an active app of the workspace holds.",
      ),
      tag(
        "Integration sync",
        "Rules that keep a project's tasks in sync with issues in a connected tool, and the review of paused links.",
      ),
      tag("GitHub", "Connect a project to a GitHub repository."),
      tag("GitLab", "Connect a project to a GitLab project."),
      tag("Gitea", "Connect a project to a Gitea repository."),
      tag(
        "Tangled",
        "Connect a project to a Tangled repository, and receive its signed webhooks.",
      ),
      tag("Generic Webhook", "A project's outgoing webhook for task events."),
      tag("Slack", "Send a project's task events to Slack."),
      tag("Discord", "Send a project's task events to Discord."),
      tag("Mattermost", "Send a project's task events to Mattermost."),
      tag("Telegram", "Send a project's task events to Telegram."),
      tag("MCP", "OAuth client registration and consent for MCP clients."),
      tag("Plugins", "Installed plugins and their settings in each workspace."),
    ],
  },
  {
    name: "Workspace and admin",
    tags: [
      tag(
        "Settings and domains",
        "Workspace settings for branding, email brands and templates, the portal and the widget, with custom domains, portal invites and usage.",
      ),
      tag(
        "Reporting and insights",
        "Reports and analytics, feedback insights and scoring factors, and surveys.",
      ),
      tag(
        "Privacy and audit",
        "Customer data access and erasure requests, retention schedules and the audit log.",
      ),
      tag(
        "Files",
        "Upload URLs and stored files for attachments, images and workspace logos.",
      ),
      tag(
        "Data transfer and jobs",
        "Imports, exports, scheduled backups and the list of background jobs.",
      ),
      tag(
        "Admin",
        "Instance administration: users, workspaces, roles, settings, mail, webhooks and the audit log. Needs instance permissions.",
      ),
      tag("Instance", "Whether the server is set up."),
      tag(
        "Config",
        "Public settings that clients read before sign-in: the name, sign-in methods and enabled features.",
      ),
      tag(
        "Desktop",
        "Turns a desktop sign-in token into the desktop app's session cookie.",
      ),
      tag(
        "Assets",
        "Downloads of uploaded files. A file of a public project needs no sign-in.",
      ),
    ],
  },
  {
    name: "Public endpoints",
    tags: [
      tag(
        "Widget (public)",
        "Endpoints that the embeddable chat and feedback widget calls. They take a widget session token, not an API key.",
      ),
      tag(
        "Customer portal (public)",
        "Endpoints that the customer portal, the public help center, the status page and the public changelog call. Some need the customer's own session.",
      ),
      tag(
        "Signed callbacks",
        "Endpoints that outside services and browsers call: provider webhooks, inbound mail, OAuth redirects and portal sign-in links. Each one checks a signature, secret, signed token or one-time code.",
      ),
    ],
  },
];

type ReferenceDocument = {
  paths?: Record<string, Record<string, { tags?: string[] } | unknown>>;
  tags?: { name: string; description?: string }[];
  "x-tagGroups"?: { name: string; tags: string[] }[];
};

/**
 * Sets the document's tag descriptions and sidebar groups, limited to the tags its operations use.
 * A tag that no group names (a new feature or a plugin) goes into a final "Other" group.
 */
export function withReferenceNavigation<T extends object>(document: T): T {
  const doc = document as ReferenceDocument;
  const used = new Set<string>();
  for (const operations of Object.values(doc.paths ?? {}))
    for (const operation of Object.values(operations))
      for (const name of (operation as { tags?: unknown[] }).tags ?? [])
        if (typeof name === "string") used.add(name);
  const known = groups.flatMap((group) => group.tags.map((t) => t.name));
  const other = [...used].filter((name) => !known.includes(name)).sort();
  doc.tags = [
    ...groups.flatMap((group) => group.tags.filter((t) => used.has(t.name))),
    ...other.map((name) => ({ name })),
  ];
  doc["x-tagGroups"] = [
    ...groups.map((group) => ({
      name: group.name,
      tags: group.tags.map((t) => t.name).filter((name) => used.has(name)),
    })),
    { name: "Other", tags: other },
  ].filter((group) => group.tags.length > 0);
  return document;
}
