import type { DeleteConversationViewResponse } from "./delete-conversation-view";
export const deleteConversationViewFixture = {
  ok: (overrides: Partial<DeleteConversationViewResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteConversationViewResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
