import type { ListHelpCenterArticleFeedbackReasonsResponse } from "./list-help-center-article-feedback-reasons";
export const listHelpCenterArticleFeedbackReasonsFixture = {
  ok: (overrides: Partial<ListHelpCenterArticleFeedbackReasonsResponse> = {}) =>
    ({
      ...{ reasons: [] },
      ...overrides,
    }) satisfies ListHelpCenterArticleFeedbackReasonsResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
