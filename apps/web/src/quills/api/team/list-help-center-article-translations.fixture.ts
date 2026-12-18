import type { ListHelpCenterArticleTranslationsResponse } from "./list-help-center-article-translations";
export const listHelpCenterArticleTranslationsFixture = {
  ok: (overrides: Partial<ListHelpCenterArticleTranslationsResponse> = {}) =>
    ({
      ...{ translations: [], statuses: [] },
      ...overrides,
    }) satisfies ListHelpCenterArticleTranslationsResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
