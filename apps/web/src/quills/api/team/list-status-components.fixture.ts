import type { ListStatusComponentsResponse } from "./list-status-components";
export const listStatusComponentsFixture = {
  ok: (overrides: Partial<ListStatusComponentsResponse> = {}) =>
    ({
      ...{ groups: [], ungrouped: [] },
      ...overrides,
    }) satisfies ListStatusComponentsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
