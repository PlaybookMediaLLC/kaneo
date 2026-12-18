import type { ListQaScorecardsResponse } from "./list-qa-scorecards";
export const listQaScorecardsFixture = {
  ok: (overrides: Partial<ListQaScorecardsResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListQaScorecardsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
