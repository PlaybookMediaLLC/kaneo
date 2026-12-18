import type { ListCsatResponsesResponse } from "./list-csat-responses";
export const listCsatResponsesFixture = {
  ok: (overrides: Partial<ListCsatResponsesResponse> = {}) =>
    ({
      ...{ items: [], nextCursor: null },
      ...overrides,
    }) satisfies ListCsatResponsesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
