import type { DeleteHelpCenterCategoryResponse } from "./delete-help-center-category";
export const deleteHelpCenterCategoryFixture = {
  ok: (overrides: Partial<DeleteHelpCenterCategoryResponse> = {}) =>
    ({
      ...{ id: "id_test_1", categoryIds: [], articleIds: [] },
      ...overrides,
    }) satisfies DeleteHelpCenterCategoryResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
