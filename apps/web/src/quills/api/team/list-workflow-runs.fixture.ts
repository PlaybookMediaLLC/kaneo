import type { ListWorkflowRunsResponse } from "./list-workflow-runs";
export const listWorkflowRunsFixture = {
  ok: (overrides: Partial<ListWorkflowRunsResponse> = {}) =>
    ({ ...{ runs: [] }, ...overrides }) satisfies ListWorkflowRunsResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
