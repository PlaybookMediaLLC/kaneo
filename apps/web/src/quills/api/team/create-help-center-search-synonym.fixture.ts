import type { CreateHelpCenterSearchSynonymResponse } from "./create-help-center-search-synonym";
export const createHelpCenterSearchSynonymFixture = {
  ok: (overrides: Partial<CreateHelpCenterSearchSynonymResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        term: "value",
        synonyms: [],
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies CreateHelpCenterSearchSynonymResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
