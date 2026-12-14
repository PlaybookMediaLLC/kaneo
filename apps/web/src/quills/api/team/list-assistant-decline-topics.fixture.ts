import type { ListAssistantDeclineTopicsResponse } from "./list-assistant-decline-topics";
export const listAssistantDeclineTopicsFixture = {
  ok: (overrides: Partial<ListAssistantDeclineTopicsResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ListAssistantDeclineTopicsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
