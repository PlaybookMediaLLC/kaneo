import type { CreateHelpCenterRedirectRuleResponse } from "./create-help-center-redirect-rule";
export const createHelpCenterRedirectRuleFixture = {
  ok: (overrides: Partial<CreateHelpCenterRedirectRuleResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        path: "value",
        targetType: "article",
        targetId: "target_id_test_1",
        targetLabel: null,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies CreateHelpCenterRedirectRuleResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
