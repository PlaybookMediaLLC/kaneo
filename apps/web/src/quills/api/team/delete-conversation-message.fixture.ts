import type { DeleteConversationMessageResponse } from "./delete-conversation-message";
export const deleteConversationMessageFixture = {
  ok: (overrides: Partial<DeleteConversationMessageResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        conversationId: "conversation_id_test_1",
        isInternal: false,
        deletedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies DeleteConversationMessageResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
