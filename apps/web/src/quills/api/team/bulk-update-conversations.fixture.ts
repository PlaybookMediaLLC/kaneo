import type { BulkUpdateConversationsResponse } from "./bulk-update-conversations";
export const bulkUpdateConversationsFixture = {
  ok: (overrides: Partial<BulkUpdateConversationsResponse> = {}) =>
    ({
      ...{
        action: "value",
        firstId: "first_id_test_1",
        count: 0,
        changedIds: [],
      },
      ...overrides,
    }) satisfies BulkUpdateConversationsResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
