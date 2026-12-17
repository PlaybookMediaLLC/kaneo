import type { BulkUpdateTicketsResponse } from "./bulk-update-tickets";
export const bulkUpdateTicketsFixture = {
  ok: (overrides: Partial<BulkUpdateTicketsResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies BulkUpdateTicketsResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
