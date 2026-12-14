import type { GetGuidanceRuleStatsResponse } from "./get-guidance-rule-stats";
export const getGuidanceRuleStatsFixture = {
  ok: (overrides: Partial<GetGuidanceRuleStatsResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies GetGuidanceRuleStatsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
