import type { FetchAssistantInboxCountsResponse } from "./fetch-assistant-inbox-counts";
export const fetchAssistantInboxCountsFixture = {
  ok: (overrides: Partial<FetchAssistantInboxCountsResponse> = {}) =>
    ({
      ...{ resolved: 0, escalated: 0, pending: 0 },
      ...overrides,
    }) satisfies FetchAssistantInboxCountsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
