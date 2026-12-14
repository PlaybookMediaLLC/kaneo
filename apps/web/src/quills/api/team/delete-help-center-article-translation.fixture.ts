import type { DeleteHelpCenterArticleTranslationResponse } from "./delete-help-center-article-translation";
export const deleteHelpCenterArticleTranslationFixture = {
  ok: (overrides: Partial<DeleteHelpCenterArticleTranslationResponse> = {}) =>
    ({
      ...{ id: "id_test_1", locale: "value" },
      ...overrides,
    }) satisfies DeleteHelpCenterArticleTranslationResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
