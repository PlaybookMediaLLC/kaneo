import type { ListHelpCenterRedirectRulesResponse } from "./list-help-center-redirect-rules";
export const listHelpCenterRedirectRulesFixture = {
  ok: (overrides: Partial<ListHelpCenterRedirectRulesResponse> = {}) =>
    ({
      ...{ rules: [], nextOffset: null },
      ...overrides,
    }) satisfies ListHelpCenterRedirectRulesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
