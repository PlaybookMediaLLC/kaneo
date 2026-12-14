import type { ListOperatorProposalsResponse } from "./list-operator-proposals";
export const listOperatorProposalsFixture = {
  ok: (overrides: Partial<ListOperatorProposalsResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ListOperatorProposalsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
