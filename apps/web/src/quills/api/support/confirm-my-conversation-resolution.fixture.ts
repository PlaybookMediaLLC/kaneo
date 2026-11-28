import type { ConfirmMyConversationResolutionResponse } from "./confirm-my-conversation-resolution";
export const confirmMyConversationResolutionFixture = {
  ok: (overrides: Partial<ConfirmMyConversationResolutionResponse> = {}) =>
    ({
      ...{
        changed: true,
        conversation: {
          id: "id_test_1",
          status: "open",
          isReadOnly: false,
          subject: null,
          preview: null,
          lastMessageAt: "2026-01-01T00:00:00.000Z",
          createdAt: "2026-01-01T00:00:00.000Z",
          unreadCount: 0,
          csatRating: null,
          csatSubmittedAt: null,
        },
      },
      ...overrides,
    }) satisfies ConfirmMyConversationResolutionResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
