import type { UpdateStatusGroupResponse } from "./update-status-group";
export const updateStatusGroupFixture = {
  ok: (overrides: Partial<UpdateStatusGroupResponse> = {}) =>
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
    }) satisfies UpdateStatusGroupResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
