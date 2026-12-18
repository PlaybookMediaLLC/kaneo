import type { ReorderStatusComponentsResponse } from "./reorder-status-components";
export const reorderStatusComponentsFixture = {
  ok: (overrides: Partial<ReorderStatusComponentsResponse> = {}) =>
    ({
      ...{ componentIds: [] },
      ...overrides,
    }) satisfies ReorderStatusComponentsResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
