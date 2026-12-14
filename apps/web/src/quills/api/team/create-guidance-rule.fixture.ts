import type { CreateGuidanceRuleResponse } from "./create-guidance-rule";
export const createGuidanceRuleFixture = {
  ok: (overrides: Partial<CreateGuidanceRuleResponse> = {}) =>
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
    }) satisfies CreateGuidanceRuleResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
