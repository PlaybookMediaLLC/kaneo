import type { SetMessageReactionResponse } from "./set-message-reaction";
export const setMessageReactionFixture = {
  ok: (overrides: Partial<SetMessageReactionResponse> = {}) =>
    ({
      ...{
        messageId: "message_id_test_1",
        conversationId: "conversation_id_test_1",
        changed: false,
        reactions: [],
      },
      ...overrides,
    }) satisfies SetMessageReactionResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
