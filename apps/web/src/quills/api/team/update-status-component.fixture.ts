import type { UpdateStatusComponentResponse } from "./update-status-component";
export const updateStatusComponentFixture = {
  ok: (overrides: Partial<UpdateStatusComponentResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        groupId: null,
        name: "value",
        description: null,
        status: "operational",
        position: 0,
        showUptime: false,
        segmentIds: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        previousStatus: "operational",
      },
      ...overrides,
    }) satisfies UpdateStatusComponentResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
