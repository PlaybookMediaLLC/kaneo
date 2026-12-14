import type { ListWorkflowVersionsResponse } from "./list-workflow-versions";
export const listWorkflowVersionsFixture = {
  ok: (overrides: Partial<ListWorkflowVersionsResponse> = {}) =>
    ({
      ...{ versions: [] },
      ...overrides,
    }) satisfies ListWorkflowVersionsResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
