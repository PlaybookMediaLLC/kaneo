import type { ShareConversationResponse } from "./share-conversation";
export const shareConversationFixture = {
  ok: (overrides: Partial<ShareConversationResponse> = {}) =>
    ({
      ...{
        share: {
          id: "id_test_1",
          conversationId: "conversation_id_test_1",
          principalId: null,
          teamId: null,
          canReply: false,
          sharedByPrincipalId: null,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      },
      ...overrides,
    }) satisfies ShareConversationResponse,
  problem: (status: 400 | 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
