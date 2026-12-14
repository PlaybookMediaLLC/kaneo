import type { ReorderGuidanceRulesResponse } from "./reorder-guidance-rules";
export const reorderGuidanceRulesFixture = {
  ok: (overrides: Partial<ReorderGuidanceRulesResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ReorderGuidanceRulesResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
