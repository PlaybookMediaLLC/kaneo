import type { ListGuidanceRulesResponse } from "./list-guidance-rules";
export const listGuidanceRulesFixture = {
  ok: (overrides: Partial<ListGuidanceRulesResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListGuidanceRulesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
