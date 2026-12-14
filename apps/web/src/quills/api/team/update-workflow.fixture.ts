import type { UpdateWorkflowResponse } from "./update-workflow";
export const updateWorkflowFixture = {
  ok: (overrides: Partial<UpdateWorkflowResponse> = {}) =>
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
        changed: false,
      },
      ...overrides,
    }) satisfies UpdateWorkflowResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
