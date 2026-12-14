import type { ListHelpCenterSearchSynonymsResponse } from "./list-help-center-search-synonyms";
export const listHelpCenterSearchSynonymsFixture = {
  ok: (overrides: Partial<ListHelpCenterSearchSynonymsResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ListHelpCenterSearchSynonymsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
