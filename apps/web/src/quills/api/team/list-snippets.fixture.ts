import type { ListSnippetsResponse } from "./list-snippets";
export const listSnippetsFixture = {
  ok: (overrides: Partial<ListSnippetsResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListSnippetsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
