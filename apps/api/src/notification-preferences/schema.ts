import { z } from "../openapi";

export const workspaceIdParam = z.object({
  workspaceId: z.string().openapi({
    description: "ID of a workspace the current user is a member of.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
});

// Secrets are write-only: a value sets it, null clears it, omitting leaves it.
export const updatePreferencesBody = z.object({
  emailEnabled: z.boolean().optional().openapi({
    description:
      "Whether to send notifications by email to the account's email address. Turning it on fails when the account has no email address.",
    example: true,
  }),
  ntfyEnabled: z.boolean().optional().openapi({
    description:
      "Whether to send notifications to an ntfy topic. Turning it on requires a server URL and topic, stored or sent in this request.",
    example: false,
  }),
  ntfyServerUrl: z.string().nullable().optional().openapi({
    description:
      "Base URL of the ntfy server, such as `https://ntfy.example.com`. Must be an http or https URL on a public address; it is trimmed before it is saved. Omitted or null keeps the stored value.",
    example: "https://ntfy.example.com",
  }),
  ntfyTopic: z.string().nullable().optional().openapi({
    description:
      "ntfy topic to publish to. Trimmed before it is saved. Omitted or null keeps the stored value.",
    example: "team-alerts",
  }),
  ntfyToken: z.string().nullable().optional().openapi({
    description:
      "Access token sent to ntfy as a Bearer token, for protected topics. Write-only: stored encrypted and never returned. Null or an empty string clears it; omitted keeps it.",
    example: "tk_example_not_a_real_token",
  }),
  gotifyEnabled: z.boolean().optional().openapi({
    description:
      "Whether to send notifications to a Gotify server. Turning it on requires a server URL and app token, stored or sent in this request.",
    example: false,
  }),
  gotifyServerUrl: z.string().nullable().optional().openapi({
    description:
      "Base URL of the Gotify server. Must be an http or https URL on a public address; it is trimmed before it is saved. Omitted or null keeps the stored value.",
    example: "https://gotify.example.com",
  }),
  gotifyToken: z.string().nullable().optional().openapi({
    description:
      "Gotify application token used to post messages. Write-only: stored encrypted and never returned. Null or an empty string clears it; omitted keeps it.",
    example: "AexampleGotifyToken",
  }),
  webhookEnabled: z.boolean().optional().openapi({
    description:
      "Whether to POST notifications as JSON to a webhook URL. Turning it on requires a webhook URL, stored or sent in this request.",
    example: false,
  }),
  webhookUrl: z.string().nullable().optional().openapi({
    description:
      "Endpoint that receives a JSON POST for each delivered notification, with `notification`, `workspace`, `project`, `task` and `user` objects (`project` and `task` are null for workspace notifications). Must be an http or https URL on a public address; it is trimmed before it is saved. Omitted or null keeps the stored value.",
    example: "https://hooks.example.com/notifications",
  }),
  webhookSecret: z.string().nullable().optional().openapi({
    description:
      "Secret used to sign webhook bodies. When set, each webhook request carries a signature header holding the hex-encoded HMAC-SHA256 of the raw request body, keyed with this secret. Write-only: stored encrypted and never returned. Null or an empty string clears it; omitted keeps it.",
    example: "whsec_example_not_a_real_secret",
  }),
  taskAssignmentEnabled: z.boolean().optional().openapi({
    description:
      "Whether to create notifications when you are assigned a task or a task assigned to you is created (`task_assignee_changed`, `task_created`). Defaults to `true`.",
    example: true,
  }),
  taskCommentEnabled: z.boolean().optional().openapi({
    description:
      "Whether to create notifications for comments on tasks assigned to you and for mentions (`task_comment`, `task_mention`). Defaults to `true`.",
    example: true,
  }),
  taskStatusChangeEnabled: z.boolean().optional().openapi({
    description:
      "Whether to create notifications when a task assigned to you changes status (`task_status_changed`). Defaults to `true`.",
    example: true,
  }),
  dueDateReminderEnabled: z.boolean().optional().openapi({
    description:
      "Whether to create due date reminders and overdue notifications (`due_date_reminder`, `task_overdue`). Defaults to `true`.",
    example: true,
  }),
  dueDateReminderLeadTimeMinutes: z
    .number()
    .int()
    .min(5)
    .max(43_200)
    .optional()
    .openapi({
      description:
        "How long before a task's due date the reminder is sent, in minutes, from 5 minutes to 30 days (43200). Defaults to 1440 (one day).",
      example: 1440,
    }),
});

export const upsertWorkspaceRuleBody = z.object({
  isActive: z.boolean().openapi({
    description:
      "Whether the rule delivers anything. `false` stops all channel delivery for this workspace while keeping the rule.",
    example: true,
  }),
  emailEnabled: z.boolean().openapi({
    description:
      "Whether to email notifications from this workspace. Requires email to be turned on in the global settings.",
    example: true,
  }),
  ntfyEnabled: z.boolean().openapi({
    description:
      "Whether to send notifications from this workspace to ntfy. Requires ntfy to be turned on and configured in the global settings.",
    example: false,
  }),
  gotifyEnabled: z.boolean().openapi({
    description:
      "Whether to send notifications from this workspace to Gotify. Requires Gotify to be turned on and configured in the global settings.",
    example: false,
  }),
  webhookEnabled: z.boolean().openapi({
    description:
      "Whether to send notifications from this workspace to the webhook. Requires the webhook to be turned on and configured in the global settings.",
    example: false,
  }),
  projectMode: z.enum(["all", "selected"]).openapi({
    description:
      "Which projects the rule covers. `all` covers every project in the workspace, and workspace-level notifications. `selected` covers only tasks in `selectedProjectIds`.",
    example: "selected",
  }),
  selectedProjectIds: z
    .array(z.string())
    .optional()
    .openapi({
      description:
        "IDs of the projects to cover when `projectMode` is `selected`. Each must be a project in this workspace that the user can access, and at least one is required unless the rule already holds projects the user can no longer access, which are kept. Ignored when `projectMode` is `all`.",
      example: ["cef5d6uaajgxwpe38vkp4khl"],
    }),
});
