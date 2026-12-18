import type { RunAssistantReleaseEvalResponse } from "./run-assistant-release-eval";
export const runAssistantReleaseEvalFixture = {
  ok: (overrides: Partial<RunAssistantReleaseEvalResponse> = {}) =>
    ({
      ...{
        releaseId: "release_id_test_1",
        evalRunId: "eval_run_id_test_1",
        passed: false,
        snapshotDigest: "value",
        results: {
          totalCases: 0,
          passedCases: 0,
          groundingScore: 0,
          escalationScore: 0,
          declineScore: 0,
          details: [],
        },
      },
      ...overrides,
    }) satisfies RunAssistantReleaseEvalResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
