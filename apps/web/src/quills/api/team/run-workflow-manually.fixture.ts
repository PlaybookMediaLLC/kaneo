import type { RunWorkflowManuallyResponse } from "./run-workflow-manually";
export const runWorkflowManuallyFixture = {
  ok: (overrides: Partial<RunWorkflowManuallyResponse> = {}) =>
    ({
      ...{
        workflowId: "workflow_id_test_1",
        conversationId: "conversation_id_test_1",
      },
      ...overrides,
    }) satisfies RunWorkflowManuallyResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
