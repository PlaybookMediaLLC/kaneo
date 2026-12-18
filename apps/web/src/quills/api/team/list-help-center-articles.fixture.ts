import type { ListHelpCenterArticlesResponse } from "./list-help-center-articles";
export const listHelpCenterArticlesFixture = {
  ok: (overrides: Partial<ListHelpCenterArticlesResponse> = {}) =>
    ({
      ...{ articles: [], nextCursor: null, hasMore: false },
      ...overrides,
    }) satisfies ListHelpCenterArticlesResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
