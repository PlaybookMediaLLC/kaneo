import type { SaveHelpCenterArticleTranslationResponse } from "./save-help-center-article-translation";
export const saveHelpCenterArticleTranslationFixture = {
  ok: (overrides: Partial<SaveHelpCenterArticleTranslationResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        locale: "value",
        title: "value",
        description: null,
        content: "value",
        status: "draft",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies SaveHelpCenterArticleTranslationResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
