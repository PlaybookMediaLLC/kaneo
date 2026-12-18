import type { ListMessagingChannelsResponse } from "./list-messaging-channels";
export const listMessagingChannelsFixture = {
  ok: (overrides: Partial<ListMessagingChannelsResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ListMessagingChannelsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
