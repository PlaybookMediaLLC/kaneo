import type { SaveConversationDraftResponse } from "./save-conversation-draft";
export const saveConversationDraftFixture = {
  ok: (overrides: Partial<SaveConversationDraftResponse> = {}) =>
    ({
      draft: {
        id: "cdrf_01h2xcejqtf2nbrexx3vqjhp41",
        conversationId: "conversation_test_1",
        mailboxId: null,
        authorPrincipalId: "principal_test_1",
        to: ["vip@example.test"],
        cc: [],
        bcc: [],
        body: "Draft reply",
        attachmentFileIds: [],
        providerDraftId: null,
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies SaveConversationDraftResponse,
  problem: (status: 400 | 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
