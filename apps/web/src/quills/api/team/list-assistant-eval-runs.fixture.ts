import type { ListAssistantEvalRunsResponse } from "./list-assistant-eval-runs";
export const listAssistantEvalRunsFixture = {
  ok: (overrides: Partial<ListAssistantEvalRunsResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ListAssistantEvalRunsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
