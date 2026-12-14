import type { UpsertMessagingChannelResponse } from "./upsert-messaging-channel";
export const upsertMessagingChannelFixture = {
  ok: (overrides: Partial<UpsertMessagingChannelResponse> = {}) =>
    ({
      ...{
        accountId: null,
        channel: "whatsapp",
        configured: false,
        enabled: false,
        externalAccountId: null,
        phoneNumber: null,
        pageId: null,
        guildId: null,
        webhookUrl: null,
        hasCredentials: false,
        updatedAt: null,
      },
      ...overrides,
    }) satisfies UpsertMessagingChannelResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
