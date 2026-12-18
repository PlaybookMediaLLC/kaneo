import type { RequestArticleTranslationResponse } from "./request-article-translation";
export const requestArticleTranslationFixture = {
  ok: (overrides: Partial<RequestArticleTranslationResponse> = {}) =>
    ({
      ...{ requested: true },
      ...overrides,
    }) satisfies RequestArticleTranslationResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
