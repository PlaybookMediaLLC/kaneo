import type { ListWorkflowsResponse } from "./list-workflows";
export const listWorkflowsFixture = {
  ok: (overrides: Partial<ListWorkflowsResponse> = {}) =>
    ({ ...{ workflows: [] }, ...overrides }) satisfies ListWorkflowsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
