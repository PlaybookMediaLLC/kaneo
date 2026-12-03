import type { GetProjectStatusMapResponse } from "./get-project-status-map";
export const getProjectStatusMapFixture = {
  ok: (overrides: Partial<GetProjectStatusMapResponse> = {}) =>
    ({
      ...{ projectId: "project_id_test_1", mappings: [] },
      ...overrides,
    }) satisfies GetProjectStatusMapResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
