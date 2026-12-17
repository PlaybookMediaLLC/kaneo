import type { ListWebSourcesResponse } from "./list-web-sources";
export const listWebSourcesFixture = {
  ok: (overrides: Partial<ListWebSourcesResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListWebSourcesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
