import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";

// Secrets are never returned: each is a *Configured boolean plus a masked preview.
export const workspaceRuleSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the workspace rule.",
      example: "vqjwk6a90kv81dixs3ndtyqd",
    }),
    workspaceId: z.string().openapi({
      description: "ID of the workspace the rule applies to.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
    workspaceName: z.string().openapi({
      description: "Current name of the workspace.",
      example: "Acme",
    }),
    isActive: z.boolean().openapi({
      description:
        "Whether the rule delivers anything. When `false`, nothing from this workspace is sent to any channel.",
      example: true,
    }),
    emailEnabled: z.boolean().openapi({
      description:
        "Whether notifications from this workspace are emailed, while email is also on globally.",
      example: true,
    }),
    ntfyEnabled: z.boolean().openapi({
      description:
        "Whether notifications from this workspace go to ntfy, while ntfy is also on and configured globally.",
      example: false,
    }),
    gotifyEnabled: z.boolean().openapi({
      description:
        "Whether notifications from this workspace go to Gotify, while Gotify is also on and configured globally.",
      example: false,
    }),
    webhookEnabled: z.boolean().openapi({
      description:
        "Whether notifications from this workspace go to the webhook, while the webhook is also on and configured globally.",
      example: false,
    }),
    projectMode: z.enum(["all", "selected"]).openapi({
      description:
        "`all` notifies for every project in the workspace; `selected` restricts it to selectedProjectIds.",
      example: "all",
    }),
    selectedProjectIds: z.array(z.string()).openapi({
      description:
        "IDs of the projects the rule covers when `projectMode` is `selected`. Projects the user can no longer access are left out of this list but stay in the rule. Empty when `projectMode` is `all`.",
      example: [],
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the rule was created, in UTC.",
      example: "2026-11-02T14:05:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the rule was last changed, in UTC.",
      example: "2026-11-20T09:30:00.000Z",
    }),
  })
  .openapi("NotificationPreferenceWorkspaceRule", {
    description:
      "The current user's delivery rule for one workspace. Notifications about tasks and workspaces are sent to email, ntfy, Gotify or a webhook only when that workspace has an active rule that covers them and the channel is on both here and in the global settings. In-app notifications do not depend on rules.",
  });

export const notificationPreferenceSchema = z
  .object({
    emailAddress: z.string().nullable().openapi({
      description:
        "Email address of the current account, where email notifications are sent. Null when the account has no email address.",
      example: "jane@example.com",
    }),
    emailEnabled: z.boolean().openapi({
      description:
        "Whether email delivery is on globally. `false` until the user turns it on.",
      example: true,
    }),
    ntfyEnabled: z.boolean().openapi({
      description: "Whether ntfy delivery is on globally.",
      example: false,
    }),
    ntfyConfigured: z.boolean().openapi({
      description: "Whether both an ntfy server URL and topic are stored.",
      example: false,
    }),
    ntfyServerUrl: z.string().nullable().openapi({
      description: "Base URL of the ntfy server. Null when not set.",
      example: "https://ntfy.example.com",
    }),
    ntfyTopic: z.string().nullable().openapi({
      description:
        "ntfy topic notifications are published to. Null when not set.",
      example: "team-alerts",
    }),
    ntfyTokenConfigured: z.boolean().openapi({
      description: "Whether an ntfy access token is stored.",
      example: false,
    }),
    maskedNtfyToken: z.string().nullable().openapi({
      description:
        "Masked preview of the stored ntfy token: the first and last four characters for tokens longer than eight characters, otherwise `••••`. Null when no token is stored.",
      example: "tk_e…oken",
    }),
    gotifyEnabled: z.boolean().openapi({
      description: "Whether Gotify delivery is on globally.",
      example: false,
    }),
    gotifyConfigured: z.boolean().openapi({
      description: "Whether both a Gotify server URL and app token are stored.",
      example: false,
    }),
    gotifyServerUrl: z.string().nullable().openapi({
      description: "Base URL of the Gotify server. Null when not set.",
      example: "https://gotify.example.com",
    }),
    gotifyTokenConfigured: z.boolean().openapi({
      description: "Whether a Gotify app token is stored.",
      example: false,
    }),
    maskedGotifyToken: z.string().nullable().openapi({
      description:
        "Masked preview of the stored Gotify token, in the same format as `maskedNtfyToken`. Null when no token is stored.",
      example: "Aexa…oken",
    }),
    webhookEnabled: z.boolean().openapi({
      description: "Whether webhook delivery is on globally.",
      example: false,
    }),
    webhookConfigured: z.boolean().openapi({
      description: "Whether a webhook URL is stored.",
      example: false,
    }),
    webhookUrl: z.string().nullable().openapi({
      description:
        "Endpoint that receives a JSON POST for each delivered notification. Null when not set.",
      example: "https://hooks.example.com/notifications",
    }),
    webhookSecretConfigured: z.boolean().openapi({
      description:
        "Whether a webhook signing secret is stored. When it is, webhook requests carry an HMAC-SHA256 signature header.",
      example: false,
    }),
    maskedWebhookSecret: z.string().nullable().openapi({
      description:
        "Masked preview of the stored webhook secret, in the same format as `maskedNtfyToken`. Null when no secret is stored.",
      example: "whse…cret",
    }),
    taskAssignmentEnabled: z.boolean().openapi({
      description:
        "Whether notifications are created when the user is assigned a task or a task assigned to them is created. `true` until turned off.",
      example: true,
    }),
    taskCommentEnabled: z.boolean().openapi({
      description:
        "Whether notifications are created for comments on the user's tasks and for mentions. `true` until turned off.",
      example: true,
    }),
    taskStatusChangeEnabled: z.boolean().openapi({
      description:
        "Whether notifications are created when a task assigned to the user changes status. `true` until turned off.",
      example: true,
    }),
    dueDateReminderEnabled: z.boolean().openapi({
      description:
        "Whether due date reminders and overdue notifications are created. `true` until turned off.",
      example: true,
    }),
    dueDateReminderLeadTimeMinutes: z.number().openapi({
      description:
        "How long before a due date the reminder fires, in minutes. Defaults to 1440 (one day).",
      example: 1440,
    }),
    workspaces: z.array(workspaceRuleSchema).openapi({
      description:
        "The user's per-workspace delivery rules, oldest first. A workspace with no rule gets in-app notifications only; nothing from it is sent to email, ntfy, Gotify or the webhook.",
    }),
    createdAt: nullableResponseTimestamp.openapi({
      description:
        "Time the user first saved notification preferences, in UTC. Null when they never have, in which case every value shown is a default.",
      example: "2026-11-02T14:05:00.000Z",
    }),
    updatedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the global notification preferences were last changed, in UTC. Null when they were never saved.",
      example: "2026-11-20T09:30:00.000Z",
    }),
  })
  .openapi("NotificationPreferences", {
    description:
      "How the current user is notified: global channels, notification categories and per-workspace delivery rules. Secrets are never returned; each is reported as a configured flag and a masked preview.",
  });
