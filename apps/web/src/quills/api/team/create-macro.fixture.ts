import type { CreateMacroResponse } from "./create-macro";
export const createMacroFixture = {
  ok: (overrides: Partial<CreateMacroResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        body: "value",
        scope: "support",
        actions: [],
      },
      ...overrides,
    }) satisfies CreateMacroResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
