import type { ListStatusSubscribersResponse } from "./list-status-subscribers";
export const listStatusSubscribersFixture = {
  ok: (overrides: Partial<ListStatusSubscribersResponse> = {}) =>
    ({
      ...{
        subscribers: [],
        nextCursor: null,
        hasMore: false,
        counts: { total: 0, active: 0, unsubscribed: 0 },
      },
      ...overrides,
    }) satisfies ListStatusSubscribersResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
