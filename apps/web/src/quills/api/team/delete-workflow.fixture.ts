import type { DeleteWorkflowResponse } from "./delete-workflow";
export const deleteWorkflowFixture = {
  ok: (overrides: Partial<DeleteWorkflowResponse> = {}) =>
    ({ ...{ id: "id_test_1" }, ...overrides }) satisfies DeleteWorkflowResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
