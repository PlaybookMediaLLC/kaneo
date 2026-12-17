import type { DeleteWebSourceResponse } from "./delete-web-source";
export const deleteWebSourceFixture = {
  ok: (overrides: Partial<DeleteWebSourceResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteWebSourceResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
