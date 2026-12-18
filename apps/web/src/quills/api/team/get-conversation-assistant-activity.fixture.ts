import type { GetConversationAssistantActivityResponse } from "./get-conversation-assistant-activity";
export const getConversationAssistantActivityFixture = {
  ok: (overrides: Partial<GetConversationAssistantActivityResponse> = {}) =>
    ({
      ...{ activity: null },
      ...overrides,
    }) satisfies GetConversationAssistantActivityResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
