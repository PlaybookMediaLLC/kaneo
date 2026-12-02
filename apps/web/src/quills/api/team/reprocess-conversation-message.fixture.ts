import type { ReprocessConversationMessageResponse } from "./reprocess-conversation-message";
export const reprocessConversationMessageFixture = {
  ok: (overrides: Partial<ReprocessConversationMessageResponse> = {}) =>
    ({
      ...{ reprocessed: false, attachmentCount: 0 },
      ...overrides,
    }) satisfies ReprocessConversationMessageResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
