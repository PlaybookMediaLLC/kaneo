import type { ListHelpCenterCategoriesResponse } from "./list-help-center-categories";
export const listHelpCenterCategoriesFixture = {
  ok: (overrides: Partial<ListHelpCenterCategoriesResponse> = {}) =>
    ({
      ...{ categories: [], nextOffset: null },
      ...overrides,
    }) satisfies ListHelpCenterCategoriesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
