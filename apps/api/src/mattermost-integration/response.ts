import { integrationEventsSchema } from "../integrations/event-schemas";
import { responseTimestamp, z } from "../openapi";

// The webhook URL is a bearer credential, so only a masked form is returned.
export const mattermostIntegrationSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the integration.",
      example: "rmj63dhunda6v4ufepcb35cq",
    }),
    projectId: z.string().openapi({
      description: "ID of the project the integration belongs to.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    channelName: z.string().nullable().openapi({
      description:
        "Name of the Mattermost channel as entered, for display only. Null when not set.",
      example: "town-square",
    }),
    webhookConfigured: z.boolean().openapi({
      description: "Whether a webhook URL is stored.",
      example: true,
    }),
    maskedWebhookUrl: z.string().openapi({
      description:
        "Webhook URL with its last path segment shortened to its first and last four characters, or to `••••` when that segment has eight characters or fewer. `Configured` when the stored URL cannot be parsed.",
      example: "https://chat.example.com/hooks/xxxx…xxxx",
    }),
    events: integrationEventsSchema,
    isActive: z.boolean().nullable().openapi({
      description:
        "Whether the integration is turned on. Messages are posted only while it is `true`, the workspace is not archived and an administrator has not turned off the Mattermost provider. Null when no value was recorded.",
      example: true,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the integration was created, in UTC.",
      example: "2026-11-02T14:05:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the integration settings were last changed, in UTC.",
      example: "2026-11-20T09:30:00.000Z",
    }),
  })
  .openapi("MattermostIntegration", {
    description:
      "A project's Mattermost integration. It posts the selected task events to a Mattermost incoming webhook. The webhook URL is a credential, so only a masked form is returned.",
  });
