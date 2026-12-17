import type { UpdateTicketStatusResponse } from "./update-ticket-status";
export const updateTicketStatusFixture = {
  ok: (overrides: Partial<UpdateTicketStatusResponse> = {}) =>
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
    }) satisfies UpdateTicketStatusResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
