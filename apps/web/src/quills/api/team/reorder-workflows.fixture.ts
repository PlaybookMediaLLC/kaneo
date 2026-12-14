import type { ReorderWorkflowsResponse } from "./reorder-workflows";
export const reorderWorkflowsFixture = {
  ok: (overrides: Partial<ReorderWorkflowsResponse> = {}) =>
    ({
      ...{ workflowIds: [] },
      ...overrides,
    }) satisfies ReorderWorkflowsResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
