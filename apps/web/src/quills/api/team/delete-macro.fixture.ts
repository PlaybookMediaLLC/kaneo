import type { DeleteMacroResponse } from "./delete-macro";
export const deleteMacroFixture = {
  ok: (overrides: Partial<DeleteMacroResponse> = {}) =>
    ({ ...{ id: "id_test_1" }, ...overrides }) satisfies DeleteMacroResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
