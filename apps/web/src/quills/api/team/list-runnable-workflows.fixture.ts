import type { ListRunnableWorkflowsResponse } from "./list-runnable-workflows";
export const listRunnableWorkflowsFixture = {
  ok: (overrides: Partial<ListRunnableWorkflowsResponse> = {}) =>
    ({
      ...{ workflows: [] },
      ...overrides,
    }) satisfies ListRunnableWorkflowsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
