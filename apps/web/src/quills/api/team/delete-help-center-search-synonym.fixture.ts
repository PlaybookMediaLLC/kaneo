import type { DeleteHelpCenterSearchSynonymResponse } from "./delete-help-center-search-synonym";
export const deleteHelpCenterSearchSynonymFixture = {
  ok: (overrides: Partial<DeleteHelpCenterSearchSynonymResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteHelpCenterSearchSynonymResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
