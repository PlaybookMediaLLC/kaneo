// Integrations that ship today (apps/api/src/*-integration, quills/integrations/providers, packages/importers).
export const integrationGroups = [
  {
    title: "Chat and notifications",
    items: [
      "Slack",
      "Microsoft Teams",
      "Discord",
      "Mattermost",
      "Telegram",
      "ntfy",
    ],
  },
  { title: "Code", items: ["GitHub", "GitLab", "Gitea", "Tangled"] },
  {
    title: "Issue trackers",
    items: [
      "Jira",
      "Linear",
      "Asana",
      "ClickUp",
      "Monday",
      "Notion",
      "Trello",
      "Azure DevOps",
      "Shortcut",
    ],
  },
  {
    title: "Support and CRM",
    items: ["Zendesk", "Intercom", "Freshdesk", "HubSpot", "Salesforce"],
  },
  { title: "Data and billing", items: ["Stripe", "Segment"] },
  {
    title: "Automation",
    items: ["Zapier", "Make", "n8n", "Webhooks", "REST API", "MCP"],
  },
  {
    title: "Import from",
    items: ["Jira", "Linear", "Trello", "Plane", "Planka"],
  },
];

export const integrationCount = new Set(
  integrationGroups.flatMap((group) => group.items),
).size;
