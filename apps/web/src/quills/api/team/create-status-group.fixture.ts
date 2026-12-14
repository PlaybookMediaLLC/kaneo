import type { CreateStatusGroupResponse } from "./create-status-group";
export const createStatusGroupFixture = {
  ok: (overrides: Partial<CreateStatusGroupResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        position: 0,
        collapsed: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies CreateStatusGroupResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
