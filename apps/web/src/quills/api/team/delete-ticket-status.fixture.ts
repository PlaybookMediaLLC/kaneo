import type { DeleteTicketStatusResponse } from "./delete-ticket-status";
export const deleteTicketStatusFixture = {
  ok: (overrides: Partial<DeleteTicketStatusResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteTicketStatusResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
