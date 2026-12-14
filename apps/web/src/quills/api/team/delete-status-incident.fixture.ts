import type { DeleteStatusIncidentResponse } from "./delete-status-incident";
export const deleteStatusIncidentFixture = {
  ok: (overrides: Partial<DeleteStatusIncidentResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteStatusIncidentResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
