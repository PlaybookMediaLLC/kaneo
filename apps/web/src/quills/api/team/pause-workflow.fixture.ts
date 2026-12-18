import type { PauseWorkflowResponse } from "./pause-workflow";
export const pauseWorkflowFixture = {
  ok: (overrides: Partial<PauseWorkflowResponse> = {}) =>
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
    }) satisfies PauseWorkflowResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
