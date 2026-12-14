import type { ListAssistantToolsResponse } from "./list-assistant-tools";
export const listAssistantToolsFixture = {
  ok: (overrides: Partial<ListAssistantToolsResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListAssistantToolsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
