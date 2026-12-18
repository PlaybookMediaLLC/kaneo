import type { DeleteSnippetResponse } from "./delete-snippet";
export const deleteSnippetFixture = {
  ok: (overrides: Partial<DeleteSnippetResponse> = {}) =>
    ({ ...{ id: "id_test_1" }, ...overrides }) satisfies DeleteSnippetResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
