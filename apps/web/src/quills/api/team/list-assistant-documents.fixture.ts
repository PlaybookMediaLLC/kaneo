import type { ListAssistantDocumentsResponse } from "./list-assistant-documents";
export const listAssistantDocumentsFixture = {
  ok: (overrides: Partial<ListAssistantDocumentsResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ListAssistantDocumentsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
