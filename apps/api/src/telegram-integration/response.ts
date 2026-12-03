import { integrationEventsSchema } from "../integrations/event-schemas";
import { responseTimestamp, z } from "../openapi";

// The bot token is a bearer credential, so only a masked form is returned.
export const telegramIntegrationSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the integration.",
      example: "rmj63dhunda6v4ufepcb35cq",
    }),
    projectId: z.string().openapi({
      description: "ID of the project the integration belongs to.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    serverUrl: z.string().nullable().openapi({
      description:
        "Base URL of your own Bot API server, without a trailing slash, or null for https://api.telegram.org.",
      example: "https://telegram-bot-api.example.com",
    }),
    chatId: z.string().openapi({
      description:
        "ID of the Telegram chat, group, or channel messages are sent to.",
      example: "-1001234567890",
    }),
    threadId: z.number().nullable().openapi({
      description:
        "ID of the forum topic messages are posted in. Null to post in the main chat.",
      example: 42,
    }),
    chatLabel: z.string().nullable().openapi({
      description:
        "Display name for the chat, shown in the integration settings. Null when not set.",
      example: "Release announcements",
    }),
    botTokenConfigured: z.boolean().openapi({
      description: "Whether a bot token is stored.",
      example: true,
    }),
    maskedBotToken: z.string().openapi({
      description:
        "Bot token with the part after the colon shortened to its first and last four characters, or to `••••` when that part has eight characters or fewer. `Configured` when the stored token has no colon, and an empty string when no token is stored.",
      example: "123456789:AAEx…9abc",
    }),
    events: integrationEventsSchema,
    isActive: z.boolean().nullable().openapi({
      description:
        "Whether the integration is turned on. Messages are posted only while it is `true`, the workspace is not archived and an administrator has not turned off the Telegram provider. Null when no value was recorded.",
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
  .openapi("TelegramIntegration", {
    description:
      "A project's Telegram integration. A Telegram bot posts the selected task events to one chat. The bot token is a credential, so only a masked form is returned.",
  });
