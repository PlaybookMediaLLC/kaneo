import type { ReorderHelpCenterArticlesResponse } from "./reorder-help-center-articles";
export const reorderHelpCenterArticlesFixture = {
  ok: (overrides: Partial<ReorderHelpCenterArticlesResponse> = {}) =>
    ({
      ...{ articleIds: [] },
      ...overrides,
    }) satisfies ReorderHelpCenterArticlesResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
