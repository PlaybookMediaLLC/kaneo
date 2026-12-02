import type { GetConversationDraftResponse } from "./get-conversation-draft";
export const getConversationDraftFixture = {
  ok: (overrides: Partial<GetConversationDraftResponse> = {}) =>
    ({
      ...{ draft: null },
      ...overrides,
    }) satisfies GetConversationDraftResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
