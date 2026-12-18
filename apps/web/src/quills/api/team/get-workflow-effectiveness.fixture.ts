import type { GetWorkflowEffectivenessResponse } from "./get-workflow-effectiveness";
export const getWorkflowEffectivenessFixture = {
  ok: (overrides: Partial<GetWorkflowEffectivenessResponse> = {}) =>
    ({
      ...{ workflows: [] },
      ...overrides,
    }) satisfies GetWorkflowEffectivenessResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
