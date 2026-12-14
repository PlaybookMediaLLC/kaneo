import type { ListQaEvaluationsResponse } from "./list-qa-evaluations";
export const listQaEvaluationsFixture = {
  ok: (overrides: Partial<ListQaEvaluationsResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListQaEvaluationsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
