import type { ListWorkflowRunEventsResponse } from "./list-workflow-run-events";
export const listWorkflowRunEventsFixture = {
  ok: (overrides: Partial<ListWorkflowRunEventsResponse> = {}) =>
    ({
      ...{ events: [] },
      ...overrides,
    }) satisfies ListWorkflowRunEventsResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
