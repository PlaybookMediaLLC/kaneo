import type { ListStatusIncidentsResponse } from "./list-status-incidents";
export const listStatusIncidentsFixture = {
  ok: (overrides: Partial<ListStatusIncidentsResponse> = {}) =>
    ({
      ...{ incidents: [], nextCursor: null, hasMore: false },
      ...overrides,
    }) satisfies ListStatusIncidentsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
