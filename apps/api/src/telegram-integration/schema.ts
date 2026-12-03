import { integrationEventToggles } from "../integrations/event-schemas";
import { z } from "../openapi";
import { isPlainServerUrl } from "../plugins/telegram/config";

const telegramServerUrl = z
  .url({ protocol: /^https?$/ })
  .refine(
    isPlainServerUrl,
    "Bot API server URL must not contain a query, fragment, or credentials",
  );

export const createTelegramBody = z.object({
  botToken: z.string().min(1).openapi({
    description:
      "Telegram bot token from BotFather: an 8 to 10 digit bot ID, a colon, then 35 letters, digits, `_` or `-`. It is a credential: responses show it only masked.",
    example: "123456789:AAExampleTokenNotReal_0123456789abc",
  }),
  serverUrl: telegramServerUrl.optional().openapi({
    description:
      "Base URL of your own Telegram Bot API server, using http or https, without a query, fragment, or credentials. Trailing slashes are removed. Because the bot token travels in the request path, plain http is accepted only when the server is configured to allow private destinations. Defaults to https://api.telegram.org.",
    example: "https://telegram-bot-api.example.com",
  }),
  chatId: z.string().min(1).openapi({
    description:
      "ID of the Telegram chat, group, or channel to post to, as the Bot API's `chat_id` accepts it. Surrounding spaces are trimmed.",
    example: "-1001234567890",
  }),
  threadId: z.number().optional().openapi({
    description:
      "ID of the forum topic to post in, for a group with topics. Must be a whole number of 1 or more. Omit it to post in the main chat.",
    example: 42,
  }),
  chatLabel: z.string().optional().openapi({
    description:
      "Display name for the chat, shown in the integration settings. Surrounding spaces are trimmed, and an empty label is stored as unset.",
    example: "Release announcements",
  }),
  events: integrationEventToggles.optional().openapi({
    description: "Event toggles to set. Keys you omit use their default.",
  }),
});

// Must match TelegramIntegrationPatchBody in controllers/telegram-controller.
export const updateTelegramBody = z.object({
  botToken: z.string().optional().openapi({
    description:
      "New bot token, in the same format as on create. Required when `serverUrl` changes. Omit it to keep the current token.",
    example: "123456789:AAExampleTokenNotReal_0123456789abc",
  }),
  expectedServerUrl: telegramServerUrl.nullable().optional().openapi({
    description:
      "The serverUrl from the last read, or null for the official server. If supplied, the update is rejected when the stored server URL differs.",
    example: "https://telegram-bot-api.example.com",
  }),
  serverUrl: telegramServerUrl.nullable().optional().openapi({
    description:
      "An http(s) URL of your own Bot API server, without a query, fragment, or credentials, or null to use https://api.telegram.org. Changing it requires the bot token. Omit it to keep the current server.",
    example: "https://telegram-bot-api.example.com",
  }),
  chatId: z.string().optional().openapi({
    description:
      "New chat ID. Surrounding spaces are trimmed. Omit it to keep the current chat.",
    example: "-1001234567890",
  }),
  threadId: z.number().nullable().optional().openapi({
    description:
      "New forum topic ID, or null to post in the main chat. Omit it to keep the current value.",
    example: 42,
  }),
  chatLabel: z.string().nullable().optional().openapi({
    description:
      "New display name for the chat, or null to clear it. Omit it to keep the current value.",
    example: "Release announcements",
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
