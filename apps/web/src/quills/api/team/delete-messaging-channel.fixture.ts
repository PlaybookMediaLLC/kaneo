import type { DeleteMessagingChannelResponse } from "./delete-messaging-channel";
export const deleteMessagingChannelFixture = {
  ok: (overrides: Partial<DeleteMessagingChannelResponse> = {}) =>
    ({
      ...{ channel: "whatsapp", deleted: false, accountId: null },
      ...overrides,
    }) satisfies DeleteMessagingChannelResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
