import type { SaveHelpCenterCategoryTranslationResponse } from "./save-help-center-category-translation";
export const saveHelpCenterCategoryTranslationFixture = {
  ok: (overrides: Partial<SaveHelpCenterCategoryTranslationResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        locale: "value",
        name: "value",
        description: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies SaveHelpCenterCategoryTranslationResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
