import type { DeleteHelpCenterCategoryTranslationResponse } from "./delete-help-center-category-translation";
export const deleteHelpCenterCategoryTranslationFixture = {
  ok: (overrides: Partial<DeleteHelpCenterCategoryTranslationResponse> = {}) =>
    ({
      ...{ id: "id_test_1", locale: "value" },
      ...overrides,
    }) satisfies DeleteHelpCenterCategoryTranslationResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
