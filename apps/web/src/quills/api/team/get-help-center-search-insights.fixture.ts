import type { GetHelpCenterSearchInsightsResponse } from "./get-help-center-search-insights";
export const getHelpCenterSearchInsightsFixture = {
  ok: (overrides: Partial<GetHelpCenterSearchInsightsResponse> = {}) =>
    ({
      ...{
        totalSearches: 0,
        zeroResultCount: 0,
        clickedCount: 0,
        clickThroughRate: 0,
        zeroResultQueries: [],
        zeroClickQueries: [],
        topQueries: [],
      },
      ...overrides,
    }) satisfies GetHelpCenterSearchInsightsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
