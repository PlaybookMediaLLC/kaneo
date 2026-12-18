import type { UpdateHelpCenterArticleResponse } from "./update-help-center-article";
export const updateHelpCenterArticleFixture = {
  ok: (overrides: Partial<UpdateHelpCenterArticleResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        urlId: 0,
        slug: "value",
        title: "value",
        description: null,
        content: "value",
        status: "draft",
        publishedAt: null,
        position: null,
        segmentIds: [],
        viewCount: 0,
        helpfulCount: 0,
        notHelpfulCount: 0,
        category: { id: "id_test_1", urlId: 0, slug: "value", name: "value" },
        author: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        deletedAt: null,
        transition: "published",
        autoTranslateRequested: false,
      },
      ...overrides,
    }) satisfies UpdateHelpCenterArticleResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
