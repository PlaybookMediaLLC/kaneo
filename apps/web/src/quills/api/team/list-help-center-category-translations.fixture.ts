import type { ListHelpCenterCategoryTranslationsResponse } from "./list-help-center-category-translations";
export const listHelpCenterCategoryTranslationsFixture = {
  ok: (overrides: Partial<ListHelpCenterCategoryTranslationsResponse> = {}) =>
    ({
      ...{ translations: [], statuses: [] },
      ...overrides,
    }) satisfies ListHelpCenterCategoryTranslationsResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
