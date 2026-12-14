import type { UpdateMacroResponse } from "./update-macro";
export const updateMacroFixture = {
  ok: (overrides: Partial<UpdateMacroResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        body: "value",
        scope: "support",
        actions: [],
      },
      ...overrides,
    }) satisfies UpdateMacroResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
