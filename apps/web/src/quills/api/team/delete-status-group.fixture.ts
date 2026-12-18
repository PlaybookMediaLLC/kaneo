import type { DeleteStatusGroupResponse } from "./delete-status-group";
export const deleteStatusGroupFixture = {
  ok: (overrides: Partial<DeleteStatusGroupResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteStatusGroupResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
