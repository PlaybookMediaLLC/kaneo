import type { MarkConversationUnreadFromMessageResponse } from "./mark-conversation-unread-from-message";
export const markConversationUnreadFromMessageFixture = {
  ok: (overrides: Partial<MarkConversationUnreadFromMessageResponse> = {}) =>
    ({
      ...{
        conversationId: "conversation_id_test_1",
        agentLastReadAt: null,
        changed: false,
      },
      ...overrides,
    }) satisfies MarkConversationUnreadFromMessageResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
