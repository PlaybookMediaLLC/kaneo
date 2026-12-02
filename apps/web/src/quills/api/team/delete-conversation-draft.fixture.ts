import type { DeleteConversationDraftResponse } from "./delete-conversation-draft";
export const deleteConversationDraftFixture = {
  ok: (overrides: Partial<DeleteConversationDraftResponse> = {}) =>
    ({
      ...{ deleted: false },
      ...overrides,
    }) satisfies DeleteConversationDraftResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
