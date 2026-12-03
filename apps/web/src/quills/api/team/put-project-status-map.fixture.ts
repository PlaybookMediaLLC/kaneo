import type { PutProjectStatusMapResponse } from "./put-project-status-map";
export const putProjectStatusMapFixture = {
  ok: (overrides: Partial<PutProjectStatusMapResponse> = {}) =>
    ({
      ...{ projectId: "project_id_test_1", mappings: [] },
      ...overrides,
    }) satisfies PutProjectStatusMapResponse,
  problem: (status: 400 | 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
