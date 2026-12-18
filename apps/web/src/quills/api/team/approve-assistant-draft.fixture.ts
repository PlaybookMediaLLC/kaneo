import type { ApproveAssistantDraftResponse } from "./approve-assistant-draft";
export const approveAssistantDraftFixture = {
  ok: (overrides: Partial<ApproveAssistantDraftResponse> = {}) =>
    ({
      ...{
        draft: {
          id: "id_test_1",
          conversationId: "conversation_id_test_1",
          content: "value",
          citations: [],
          confidence: 0,
          status: "pending",
          sentMessageId: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          reviewedAt: null,
        },
        messageId: "message_id_test_1",
      },
      ...overrides,
    }) satisfies ApproveAssistantDraftResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
