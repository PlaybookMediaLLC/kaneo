import type { UpdateGuidanceRuleResponse } from "./update-guidance-rule";
export const updateGuidanceRuleFixture = {
  ok: (overrides: Partial<UpdateGuidanceRuleResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        appliesWhen: null,
        instruction: "value",
        agent: "agent",
        enabled: false,
        priority: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies UpdateGuidanceRuleResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
