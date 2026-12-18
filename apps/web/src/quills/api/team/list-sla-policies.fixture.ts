import type { ListSlaPoliciesResponse } from "./list-sla-policies";
export const listSlaPoliciesFixture = {
  ok: (overrides: Partial<ListSlaPoliciesResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListSlaPoliciesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
