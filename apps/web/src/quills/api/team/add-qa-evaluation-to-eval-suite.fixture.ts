import type { AddQaEvaluationToEvalSuiteResponse } from "./add-qa-evaluation-to-eval-suite";
export const addQaEvaluationToEvalSuiteFixture = {
  ok: (overrides: Partial<AddQaEvaluationToEvalSuiteResponse> = {}) =>
    ({
      ...{
        evaluation: {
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
        evalCaseId: "eval_case_id_test_1",
        caseKey: "value",
        name: "value",
      },
      ...overrides,
    }) satisfies AddQaEvaluationToEvalSuiteResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
