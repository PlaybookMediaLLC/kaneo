import type { BulkDeleteConversationsResponse } from "./bulk-delete-conversations";
export const bulkDeleteConversationsFixture = {
  ok: (overrides: Partial<BulkDeleteConversationsResponse> = {}) =>
    ({
      ...{ firstId: "first_id_test_1", deletedIds: [] },
      ...overrides,
    }) satisfies BulkDeleteConversationsResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
