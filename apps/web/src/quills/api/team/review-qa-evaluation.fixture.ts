import type { ReviewQaEvaluationResponse } from "./review-qa-evaluation";
export const reviewQaEvaluationFixture = {
  ok: (overrides: Partial<ReviewQaEvaluationResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        scorecardId: "scorecard_id_test_1",
        conversationId: "conversation_id_test_1",
        channel: "value",
        evaluatorType: "ai",
        evaluatorPrincipalId: null,
        overallScore: 0,
        passed: false,
        flagged: false,
        reviewStatus: "open",
        criteriaScores: [],
        summary: null,
        evalCaseId: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies ReviewQaEvaluationResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
