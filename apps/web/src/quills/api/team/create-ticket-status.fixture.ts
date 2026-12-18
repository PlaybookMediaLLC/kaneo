import type { CreateTicketStatusResponse } from "./create-ticket-status";
export const createTicketStatusFixture = {
  ok: (overrides: Partial<CreateTicketStatusResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        slug: "value",
        color: "value",
        category: "open",
        position: 0,
        isDefault: false,
        publicStage: "received",
      },
      ...overrides,
    }) satisfies CreateTicketStatusResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
