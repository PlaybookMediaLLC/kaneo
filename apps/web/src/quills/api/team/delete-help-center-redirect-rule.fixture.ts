import type { DeleteHelpCenterRedirectRuleResponse } from "./delete-help-center-redirect-rule";
export const deleteHelpCenterRedirectRuleFixture = {
  ok: (overrides: Partial<DeleteHelpCenterRedirectRuleResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteHelpCenterRedirectRuleResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
