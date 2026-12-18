import type { GetWorkflowResponse } from "./get-workflow";
export const getWorkflowFixture = {
  ok: (overrides: Partial<GetWorkflowResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        class: "value",
        status: "draft",
        sortOrder: 0,
        triggerType: "value",
        graph: { nodes: [], edges: [] },
        actorPrincipalId: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies GetWorkflowResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
