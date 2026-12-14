import type { ListHelpCenterReviewQueueResponse } from "./list-help-center-review-queue";
export const listHelpCenterReviewQueueFixture = {
  ok: (overrides: Partial<ListHelpCenterReviewQueueResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ListHelpCenterReviewQueueResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
