import type { UpdateConversationMessageResponse } from "./update-conversation-message";
export const updateConversationMessageFixture = {
  ok: (overrides: Partial<UpdateConversationMessageResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        conversationId: "conversation_id_test_1",
        senderType: "visitor",
        isInternal: false,
        authorPrincipalId: null,
        authorName: null,
        content: "value",
        systemKind: null,
        systemActorPrincipalId: null,
        emailAuth: null,
        widgetMetadata: null,
        embeds: [],
        attachments: [],
        reactions: [],
        flaggedAt: null,
        sendStatus: "sent",
        scheduledSendAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        editedAt: null,
        redactedAt: null,
        redactedByPrincipalId: null,
        redactedByName: null,
        redactionReason: null,
      },
      ...overrides,
    }) satisfies UpdateConversationMessageResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
