import { integrationEventToggles } from "../integrations/event-schemas";
import { z } from "../openapi";

export const createDiscordBody = z.object({
  webhookUrl: z.string().min(1).openapi({
    description:
      "Discord webhook URL, in the form `https://discord.com/api/webhooks/{id}/{token}`. The `discordapp.com` host is also accepted. It is a credential: responses show it only masked.",
    example:
      "https://discord.com/api/webhooks/123456789012345678/EXAMPLE-not-a-real-token",
  }),
  channelName: z.string().optional().openapi({
    description:
      "Name of the Discord channel, shown in the integration settings. It does not change where messages go: Discord posts to the channel the webhook was created for. Surrounding spaces are trimmed, and an empty name is stored as unset.",
    example: "#releases",
  }),
  events: integrationEventToggles.optional().openapi({
    description: "Event toggles to set. Keys you omit use their default.",
  }),
});

export const updateDiscordBody = z.object({
  webhookUrl: z.string().optional().openapi({
    description:
      "New Discord webhook URL. Omit it, or send an empty string, to keep the current URL.",
    example:
      "https://discord.com/api/webhooks/123456789012345678/EXAMPLE-not-a-real-token",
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
