import type { ReorderStatusGroupsResponse } from "./reorder-status-groups";
export const reorderStatusGroupsFixture = {
  ok: (overrides: Partial<ReorderStatusGroupsResponse> = {}) =>
    ({
      ...{ groupIds: [] },
      ...overrides,
    }) satisfies ReorderStatusGroupsResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
