import type { MarkHelpCenterArticleReviewedResponse } from "./mark-help-center-article-reviewed";
export const markHelpCenterArticleReviewedFixture = {
  ok: (overrides: Partial<MarkHelpCenterArticleReviewedResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        slug: "value",
        title: "value",
        ownerId: null,
        ownerName: null,
        reviewBy: null,
        lastReviewedAt: null,
        staleReason: null,
        staleDetails: null,
        staleFlaggedAt: null,
        helpfulCount: 0,
        notHelpfulCount: 0,
        links: [],
      },
      ...overrides,
    }) satisfies MarkHelpCenterArticleReviewedResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
