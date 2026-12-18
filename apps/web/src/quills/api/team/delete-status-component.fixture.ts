import type { DeleteStatusComponentResponse } from "./delete-status-component";
export const deleteStatusComponentFixture = {
  ok: (overrides: Partial<DeleteStatusComponentResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteStatusComponentResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
