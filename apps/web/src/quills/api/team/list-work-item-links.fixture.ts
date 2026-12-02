import type { ListWorkItemLinksResponse } from "./list-work-item-links";
export const listWorkItemLinksFixture = {
  ok: (overrides: Partial<ListWorkItemLinksResponse> = {}) =>
    ({
      ...{ items: [], nextOffset: null },
      ...overrides,
    }) satisfies ListWorkItemLinksResponse,
  problem: (status: 400 | 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
