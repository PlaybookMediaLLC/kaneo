import type { DeleteHelpCenterArticleResponse } from "./delete-help-center-article";
export const deleteHelpCenterArticleFixture = {
  ok: (overrides: Partial<DeleteHelpCenterArticleResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteHelpCenterArticleResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
