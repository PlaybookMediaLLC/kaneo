import type { DeleteGuidanceRuleResponse } from "./delete-guidance-rule";
export const deleteGuidanceRuleFixture = {
  ok: (overrides: Partial<DeleteGuidanceRuleResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteGuidanceRuleResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
