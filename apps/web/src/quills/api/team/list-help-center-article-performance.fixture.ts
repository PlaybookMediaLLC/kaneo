import type { ListHelpCenterArticlePerformanceResponse } from "./list-help-center-article-performance";
export const listHelpCenterArticlePerformanceFixture = {
  ok: (overrides: Partial<ListHelpCenterArticlePerformanceResponse> = {}) =>
    ({
      ...{ articles: [] },
      ...overrides,
    }) satisfies ListHelpCenterArticlePerformanceResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
