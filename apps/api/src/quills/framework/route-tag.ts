// The API reference groups support routes by the first segment of their path. A new segment falls
// back to FALLBACK_TAG until it is added here. openapi-reference.ts describes each tag and its group.

export const FALLBACK_TAG = "Other support endpoints";

const tags: Record<string, string> = {
  conversations: "Conversations",
  "conversation-messages": "Conversations",
  "conversation-tags": "Conversations",
  "conversation-attributes": "Conversations",
  "test-conversations": "Conversations",
  "access-links": "Conversations",
  tickets: "Tickets",
  "ticket-statuses": "Tickets",
  "ticket-types": "Tickets",
  "ticket-stage-labels": "Tickets",
  inbox: "Inbox and views",
  "conversation-views": "Inbox and views",
  macros: "Inbox and views",
  context: "Inbox and views",
  "read-batch": "Inbox and views",
  search: "Inbox and views",
  support: "Inbox settings and channels",
  channels: "Inbox settings and channels",
  voice: "Inbox settings and channels",
  assistant: "AI assistant",
  "assistant-drafts": "AI assistant",
  qa: "AI assistant",
  operator: "AI assistant",
  "help-center": "Help center",
  posts: "Feedback boards",
  boards: "Feedback boards",
  comments: "Feedback boards",
  tags: "Feedback boards",
  statuses: "Feedback boards",
  moderation: "Feedback boards",
  "post-views": "Feedback boards",
  "merge-suggestions": "Feedback boards",
  suggestions: "Feedback boards",
  "feedback-signals": "Feedback boards",
  links: "Feedback boards",
  tasks: "Feedback boards",
  roadmaps: "Roadmaps",
  changelog: "Changelog and releases",
  "changelog-subscribers": "Changelog and releases",
  "changelog-engagement": "Changelog and releases",
  releases: "Changelog and releases",
  status: "Status page",
  users: "Contacts and companies",
  "user-attributes": "Contacts and companies",
  "user-tags": "Contacts and companies",
  companies: "Contacts and companies",
  "company-attributes": "Contacts and companies",
  segments: "Contacts and companies",
  people: "Contacts and companies",
  profiles: "Contacts and companies",
  teams: "Teammates and teams",
  principals: "Teammates and teams",
  mentions: "Teammates and teams",
  automation: "Automation and SLAs",
  "sla-policies": "Automation and SLAs",
  integrations: "Integrations",
  "integration-catalog": "Integrations",
  "integration-syncs": "Integrations",
  "integration-platform-credentials": "Integrations",
  oauth: "Integrations",
  webhooks: "Webhooks and apps",
  events: "Webhooks and apps",
  "app-registrations": "Webhooks and apps",
  notifications: "Support notifications",
  "notification-preferences": "Support notifications",
  devices: "Support notifications",
  settings: "Settings and domains",
  operations: "Settings and domains",
  portal: "Settings and domains",
  privacy: "Privacy and audit",
  "audit-events": "Privacy and audit",
  reporting: "Reporting and insights",
  feedback: "Reporting and insights",
  surveys: "Reporting and insights",
  files: "Files",
  storage: "Files",
  transfer: "Data transfer and jobs",
  jobs: "Data transfer and jobs",
};

/**
 * The API reference tag of a support route. `path` is the declared path, relative to the
 * workspace. App routes stay together, because they need an API key that an app holds.
 */
export function routeTag(audience: string, path: string): string {
  if (audience === "signed" || audience === "internal")
    return "Signed callbacks";
  if (audience === "app") return "Webhooks and apps";
  const segment = path.split("/")[1] ?? "";
  if (audience !== "teammate")
    return segment === "widget"
      ? "Widget (public)"
      : "Customer portal (public)";
  return tags[segment] ?? FALLBACK_TAG;
}
