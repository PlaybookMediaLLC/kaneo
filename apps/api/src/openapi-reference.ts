import { brandText } from "@kaneo/branding";

// The API reference page (Scalar) reads three things from here: the introduction, whose headings
// become sidebar entries; a description for each tag; and the sidebar groups. Scalar hides a tag
// that no group names, so withReferenceNavigation puts any undescribed tag into "Other".
// Only literal arguments of brandText are branded, so lines that name the product use it.

export const referenceIntroduction = [
  "## Introduction",
  "",
  brandText(
    "The Kaneo API lets your code do what people do in the Kaneo app. It covers the support inbox, conversations and tickets, the AI assistant, the help center, feedback boards, roadmaps, the changelog, the status page, contacts and companies, projects and tasks, and integrations.",
  ),
  "",
  "The sidebar groups endpoints by area. Each endpoint lists its parameters, request body, responses and errors. A first request lists the workspaces you belong to:",
  "",
  "```bash",
  brandText("curl https://cloud.kaneo.app/api/workspace \\"),
  '  -H "Authorization: Bearer $API_KEY"',
  "```",
  "",
  "## Base URL",
  "",
  "Paths in this reference are relative to the server URL shown above, which ends in `/api`. For example, `GET /workspace` is:",
  "",
  "```text",
  brandText("https://cloud.kaneo.app/api/workspace"),
  "```",
  "",
  "The server publishes the OpenAPI document behind this reference at `GET /openapi`.",
  "",
  "## Authentication",
  "",
  "Most endpoints need a credential in the `Authorization` header:",
  "",
  "```text",
  "Authorization: Bearer <API key or session token>",
  "```",
  "",
  "You can also send an API key in the `x-api-key` header. A missing, unknown, disabled or expired credential gets `401` with the code `UNAUTHORIZED`.",
  "",
  "### API keys",
  "",
  "Create a key in the app under **Settings → Account → API Keys**. Copy it when it is shown, because it is not shown again. A key expires after 1, 7, 30 or 90 days, or never, as you choose. Revoke it on the same page.",
  "",
  "A key acts as the person who created it. It reaches only the workspaces that person belongs to, and does only what their role in each workspace allows.",
  "",
  "Some keys also carry a permission scope, such as the key that an installed app receives. A scoped key does only what both its scope and the owner's role allow. A missing scope gets `403` with `API_KEY_SCOPE`, and a missing role permission gets `403` with `MISSING_PERMISSION`. Both list what is missing in `missingPermissions`, as `resource:action`, for example `task:update`.",
  "",
  "A few endpoints refuse API keys and need a signed-in session, for example the ones that create or change credentials. They answer `403` with `SESSION_REQUIRED`.",
  "",
  "### Session tokens",
  "",
  "Signing in creates a session. The web app sends it as a cookie. Other clients can send the session token as `Authorization: Bearer <token>`. The device authorization flow (`POST /auth/device/code`, then `POST /auth/device/token`) gives command-line tools a token that works the same way.",
  "",
  "### Endpoints with their own authentication",
  "",
  "Endpoints that show no authentication in this reference do not use the scheme above. Some need no credential, such as the instance status, the instance configuration and public project pages. Calendar feeds carry a secret token in their URL. Others check a credential themselves, and their descriptions say how. Three groups work this way:",
  "",
  "- **Widget (public)**: the embeddable chat and feedback widget. Get a widget session token from *Start an anonymous widget session*, or from *Identify a widget visitor with a signed token*, which takes a short-lived HS256 JWT that your server signs with the workspace's widget secret. Send the token as `Authorization: Bearer <token>`. A widget session lasts 7 days. It ends early when the widget is turned off or its secret is replaced.",
  "- **Customer portal (public)**: the customer portal, the public help center, the status page and the public changelog. Some of these work without signing in. The others act for a signed-in customer and read the customer's own session. They never accept an API key.",
  "- **Signed callbacks**: called by other services, not by your code. They receive GitHub, GitLab and Slack events, Segment identify calls, inbound mail, mail delivery events, OAuth redirects and portal sign-in links. Each one checks the sender's signature, shared secret, signed token or one-time code first. A repeated delivery changes nothing.",
  "",
  "## IDs",
  "",
  "Support, feedback and content records use TypeIDs. A TypeID is a lowercase prefix that names the record type, an underscore, and 26 base32 characters that encode a UUID:",
  "",
  "```text",
  "conversation_01h455vb4pex5vsknk084sn02q",
  "```",
  "",
  "Common prefixes are `conversation`, `conversation_msg`, `ticket`, `post`, `board`, `article`, `changelog`, `roadmap`, `company`, `segment` and `webhook`. A `user` ID names a customer. A `principal` ID names anyone who acts in a workspace, a teammate or a customer.",
  "",
  "Most endpoints that take one of these IDs also accept the bare UUID, such as `01890a5d-ac96-774b-bcce-b302099a8057`, and responses use the TypeID. An ID with the wrong prefix fails validation. Each parameter says which prefix it expects.",
  "",
  "Projects, tasks, workspaces, labels and the other project records use opaque string IDs. Do not build or parse IDs yourself.",
  "",
  "## Requests and responses",
  "",
  "- Send request bodies as JSON, with `Content-Type: application/json`. Responses are JSON, except where an endpoint says otherwise: feeds, sitemaps, calendar files, file downloads and redirects.",
  "- Timestamps are ISO 8601 strings in UTC, such as `2026-03-14T09:26:53.589Z`.",
  "- A field that the schema marks as nullable is sent as `null` when it has no value. An optional field may be left out.",
  "- Strings, lists and page sizes have documented limits. A value outside them fails validation.",
  "- Some create endpoints take an `idempotencyKey`, so that a retried request does not create a second record. On those endpoints you can send the key in the `Idempotency-Key` header instead. Each one describes what happens when a key comes back with different content.",
  "",
  "## Pagination",
  "",
  "List endpoints return one page at a time. Each endpoint documents its own parameters, in one of these styles:",
  "",
  "- **Cursor**: send `limit`, then pass the response's `nextCursor` as `cursor` to get the next page. `nextCursor` is `null` on the last page. Some responses also include `hasMore`. Some message timelines page backwards with `before`.",
  "- **Offset**: send `limit` and `offset`. The response includes `nextOffset`, which is `null` on the last page, or `total` or `hasMore`.",
  "- **Page number**: send `page`, starting at 1, and `limit`. The response includes totals, so you can tell when to stop.",
  "",
  "Each endpoint documents the minimum, maximum and default of its `limit`. The maximum is usually 100. Where a maximum is documented, a larger value fails with `400` and `VALIDATION_ERROR`.",
  "",
  "## Errors",
  "",
  "Errors use standard HTTP status codes and a JSON body, the `ApiError` schema:",
  "",
  "```json",
  "{",
  '  "message": "Insufficient API key scope",',
  '  "code": "API_KEY_SCOPE",',
  '  "missingPermissions": ["task:update"]',
  "}",
  "```",
  "",
  "- `message` is for people. Do not parse it.",
  "- `code` is a stable `UPPER_SNAKE_CASE` value. Branch on it. Most codes follow the status, such as `NOT_FOUND` for `404`. Some are more specific, such as `VALIDATION_ERROR`, `MISSING_PERMISSION`, `API_KEY_SCOPE` and `SESSION_REQUIRED`.",
  "- `issues` lists every invalid input when `code` is `VALIDATION_ERROR`.",
  "- `missingPermissions` lists what the caller lacks, as `resource:action`.",
  "",
  'New fields may be added, so ignore the ones you do not recognize. The device authorization and MCP OAuth endpoints follow their standards instead and answer with `{"error": "..."}` bodies.',
  "",
  "### Validation errors",
  "",
  "A request that fails validation gets `400` with `VALIDATION_ERROR`. `message` repeats the first issue, and `issues` lists all of them:",
  "",
  "```json",
  "{",
  '  "message": "title: Too small: expected string to have >=1 characters",',
  '  "code": "VALIDATION_ERROR",',
  '  "issues": [',
  "    {",
  '      "path": "body.title",',
  '      "message": "Too small: expected string to have >=1 characters",',
  '      "code": "too_small",',
  '      "origin": "string",',
  '      "minimum": 1',
  "    }",
  "  ]",
  "}",
  "```",
  "",
  "Each `path` starts with the part of the request that failed (`body`, `query`, `params` or `header`), then the field. `code` is the validator's issue code, such as `too_small`, `too_big`, `invalid_type` or `invalid_format`. Translate from it rather than from the English `message`. A size issue also has `origin` and `minimum` or `maximum`.",
  "",
  "### Common status codes",
  "",
  "| Status | Meaning |",
  "| --- | --- |",
  "| `400` | The request is invalid. See `issues`. |",
  "| `401` | The credential is missing, unknown, disabled or expired. |",
  "| `403` | The credential is valid but may not do this. See `code` and `missingPermissions`. |",
  "| `404` | The record does not exist or you cannot see it. A workspace or record that you cannot access gets `404`, the same as one that does not exist. |",
  "| `409` | The request conflicts with the current state. |",
  "| `413` | The request body is too large. |",
  "| `429` | Too many requests. Wait the number of seconds in `Retry-After`. |",
  "| `500` | An unexpected server error. The body never includes internal details. |",
  "| `502`, `503` | A service that the request needs failed or is not set up. |",
  "",
  "Retry only `408`, `429` and `5xx` responses, and only requests that are safe to repeat. Change the request before you send it again after any other `4xx`.",
  "",
  "## Rate limits",
  "",
  "Each API key may make 100 requests in a 60-second window by default. Requests made with a session do not count against it.",
  "",
  "The window follows the key's most recent request. Each counted request starts the 60 seconds again, and the count resets only after a full window passes with no requests. A steady stream of requests therefore keeps the window open: after 100 requests, the key is limited until it has been idle for 60 seconds.",
  "",
  "When the key has a rate limit, responses to its requests include these headers:",
  "",
  "| Header | Meaning |",
  "| --- | --- |",
  "| `X-RateLimit-Limit` | Requests the key may make per window. |",
  "| `X-RateLimit-Remaining` | Requests left in the current window. |",
  "| `X-RateLimit-Reset` | Unix time in seconds when the window resets, if the key makes no more requests. |",
  "",
  "Over the limit, the API answers `429` with the code `RATE_LIMITED` and a `Retry-After` header with the seconds to wait. A key can also have a usage quota. When the quota runs out, the API answers `429` with the message `API key usage limit exceeded`, and with `Retry-After` when the quota refills at a known time.",
  "",
  "Public widget and portal endpoints that change data count attempts per client IP address and workspace, and some also per signed-in account. They answer `429` with `Retry-After` over their limit. Sign-in and other account endpoints under `/auth` can have their own per-IP limits.",
  "",
  "## Webhooks",
  "",
  "### Workspace webhooks",
  "",
  "Create a webhook with the endpoints under **Webhooks and apps**, and choose the support, feedback and content events it receives. Each event arrives as a `POST` with a JSON body:",
  "",
  "```json",
  "{",
  '  "id": "evt_01h455vb4pex5vsknk084sn02q",',
  '  "type": "conversation.created",',
  '  "createdAt": "2026-03-14T09:26:53.589Z",',
  '  "data": {',
  '    "messageId": "conversation_msg_01h455vb4pex5vsknk084sn02q",',
  '    "entityType": "conversation",',
  '    "entityId": "conversation_01h455vb4pex5vsknk084sn02q"',
  "  }",
  "}",
  "```",
  "",
  "`data` holds the event's own fields, plus the type and ID of the record it is about. Each delivery also carries headers with the event type, a delivery key, a Unix timestamp in seconds and the signature. The endpoint that creates a webhook names the timestamp and signature headers.",
  "",
  "The signature is `sha256=` followed by the hex HMAC-SHA256 of the timestamp, a dot and the raw body, keyed with the webhook's signing secret. To verify a delivery, compute the same HMAC, compare the two values in constant time, and reject old timestamps. The secret is shown once, when you create the webhook or rotate its secret.",
  "",
  "Answer with a `2xx` status within 5 seconds. A delivery that gets `408`, `429` or a `5xx` status is retried, up to 10 attempts in all. Retries keep the same delivery key, so use it to drop duplicates. A delivery whose outcome is unknown, such as one that timed out, is not sent again. You can replay deliveries, and catch up after downtime with the outbox events endpoint.",
  "",
  "### Project webhooks",
  "",
  "A project's outgoing webhook, under **Generic Webhook**, sends the task events you select. When the webhook has a secret, each request is signed with the hex HMAC-SHA256 of the raw body, keyed with that secret.",
  "",
  "## Versioning and stability",
  "",
  "The API has one version, shown at the top of this page. Paths do not carry a version.",
  "",
  "New endpoints, optional request fields, response fields, enum values and error codes can be added at any time. Write clients that ignore fields they do not recognize and that handle enum values they have not seen. The OpenAPI document at `GET /openapi` always describes the server that answers it.",
].join("\n");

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
