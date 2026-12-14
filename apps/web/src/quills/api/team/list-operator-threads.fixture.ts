import type { ListOperatorThreadsResponse } from "./list-operator-threads";
export const listOperatorThreadsFixture = {
  ok: (overrides: Partial<ListOperatorThreadsResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListOperatorThreadsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
