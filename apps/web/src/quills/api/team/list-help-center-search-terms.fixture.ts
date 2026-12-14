import type { ListHelpCenterSearchTermsResponse } from "./list-help-center-search-terms";
export const listHelpCenterSearchTermsFixture = {
  ok: (overrides: Partial<ListHelpCenterSearchTermsResponse> = {}) =>
    ({
      ...{ days: 0, terms: [] },
      ...overrides,
    }) satisfies ListHelpCenterSearchTermsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
