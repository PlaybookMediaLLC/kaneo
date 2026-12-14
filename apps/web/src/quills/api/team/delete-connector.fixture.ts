import type { DeleteConnectorResponse } from "./delete-connector";
export const deleteConnectorFixture = {
  ok: (overrides: Partial<DeleteConnectorResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteConnectorResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
