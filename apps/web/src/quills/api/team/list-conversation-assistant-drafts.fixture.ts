import type { ListConversationAssistantDraftsResponse } from "./list-conversation-assistant-drafts";
export const listConversationAssistantDraftsFixture = {
  ok: (overrides: Partial<ListConversationAssistantDraftsResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ListConversationAssistantDraftsResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
