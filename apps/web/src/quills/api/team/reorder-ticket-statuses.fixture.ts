import type { ReorderTicketStatusesResponse } from "./reorder-ticket-statuses";
export const reorderTicketStatusesFixture = {
  ok: (overrides: Partial<ReorderTicketStatusesResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ReorderTicketStatusesResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
