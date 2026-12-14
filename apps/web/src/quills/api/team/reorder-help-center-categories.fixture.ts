import type { ReorderHelpCenterCategoriesResponse } from "./reorder-help-center-categories";
export const reorderHelpCenterCategoriesFixture = {
  ok: (overrides: Partial<ReorderHelpCenterCategoriesResponse> = {}) =>
    ({
      ...{ categoryIds: [] },
      ...overrides,
    }) satisfies ReorderHelpCenterCategoriesResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
