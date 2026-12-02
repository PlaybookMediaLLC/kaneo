import { integrationEventToggles } from "../integrations/event-schemas";
import { z } from "../openapi";

export const createSlackBody = z.object({
  webhookUrl: z.string().min(1).openapi({
    description:
      "Slack incoming webhook URL, in the form `https://hooks.slack.com/services/{team}/{bot}/{secret}`. It is a credential: responses show it only masked.",
    example:
      "https://hooks.slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXXXXXX",
  }),
  channelName: z.string().optional().openapi({
    description:
      "Name of the Slack channel, shown in the integration settings. It does not change where messages go: Slack posts to the channel the webhook was created for. Surrounding spaces are trimmed, and an empty name is stored as unset.",
    example: "#releases",
  }),
  events: integrationEventToggles.optional().openapi({
    description: "Event toggles to set. Keys you omit use their default.",
  }),
});

export const updateSlackBody = z.object({
  webhookUrl: z.string().optional().openapi({
    description:
      "New Slack incoming webhook URL. Omit it, or send an empty string, to keep the current URL.",
    example:
      "https://hooks.slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXXXXXX",
  }),
  channelName: z.string().nullable().optional().openapi({
    description:
      "New channel name for the settings display. Send null or an empty string to clear it; omit it to keep the current name.",
    example: "#releases",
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
