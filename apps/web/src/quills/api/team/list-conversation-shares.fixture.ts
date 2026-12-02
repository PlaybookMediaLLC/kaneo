import type { ListConversationSharesResponse } from "./list-conversation-shares";
export const listConversationSharesFixture = {
  ok: (overrides: Partial<ListConversationSharesResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ListConversationSharesResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
