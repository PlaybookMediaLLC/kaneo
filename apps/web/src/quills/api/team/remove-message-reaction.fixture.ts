import type { RemoveMessageReactionResponse } from "./remove-message-reaction";
export const removeMessageReactionFixture = {
  ok: (overrides: Partial<RemoveMessageReactionResponse> = {}) =>
    ({
      ...{
        messageId: "message_id_test_1",
        conversationId: "conversation_id_test_1",
        changed: false,
        reactions: [],
      },
      ...overrides,
    }) satisfies RemoveMessageReactionResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
