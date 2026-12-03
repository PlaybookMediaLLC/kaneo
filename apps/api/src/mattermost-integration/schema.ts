import { integrationEventToggles } from "../integrations/event-schemas";
import { z } from "../openapi";

export const createMattermostBody = z.object({
  webhookUrl: z.string().min(1).openapi({
    description:
      "Mattermost incoming webhook URL. It must use HTTPS, and its host must resolve to a public address unless the server is configured to allow private destinations. It is a credential: responses show it only masked.",
    example: "https://chat.example.com/hooks/xxxxxxxxxxxxxxxxxxxxxxxxxx",
  }),
  channelName: z.string().optional().openapi({
    description:
      "Name of the Mattermost channel, shown in the integration settings. It does not change where messages go: Mattermost posts to the channel the webhook was created for. Surrounding spaces are trimmed, and an empty name is stored as unset.",
    example: "town-square",
  }),
  events: integrationEventToggles.optional().openapi({
    description: "Event toggles to set. Keys you omit use their default.",
  }),
});

export const updateMattermostBody = z.object({
  webhookUrl: z.string().optional().openapi({
    description:
      "New Mattermost incoming webhook URL, trimmed before validation. Omit it to keep the current URL.",
    example: "https://chat.example.com/hooks/xxxxxxxxxxxxxxxxxxxxxxxxxx",
  }),
  channelName: z.string().nullable().optional().openapi({
    description:
      "New channel name for the settings display. Send null or an empty string to clear it; omit it to keep the current name.",
    example: "town-square",
  }),
  isActive: z.boolean().optional().openapi({
    description:
      "Whether the integration posts messages. Send `false` to pause it without losing its settings. Omit it to keep the current value.",
    example: true,
  }),
  events: integrationEventToggles.optional().openapi({
    description:
      "Event toggles to change. Keys you omit keep their current value.",
  }),
});
