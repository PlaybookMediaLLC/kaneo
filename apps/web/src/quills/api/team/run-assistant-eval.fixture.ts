import type { RunAssistantEvalResponse } from "./run-assistant-eval";
export const runAssistantEvalFixture = {
  ok: (overrides: Partial<RunAssistantEvalResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        channel: "value",
        model: "value",
        promptDigest: "value",
        totalCases: 0,
        passedCases: 0,
        groundingScore: 0,
        escalationScore: 0,
        declineScore: 0,
        passed: false,
        details: [],
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies RunAssistantEvalResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
