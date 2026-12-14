import type { DeleteStatusTemplateResponse } from "./delete-status-template";
export const deleteStatusTemplateFixture = {
  ok: (overrides: Partial<DeleteStatusTemplateResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteStatusTemplateResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
