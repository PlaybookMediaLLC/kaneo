import type { RetryConversationMessageSendResponse } from "./retry-conversation-message-send";
export const retryConversationMessageSendFixture = {
  ok: (overrides: Partial<RetryConversationMessageSendResponse> = {}) =>
    ({
      ...{ sent: false, messageId: null },
      ...overrides,
    }) satisfies RetryConversationMessageSendResponse,
  problem: (status: 400 | 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
