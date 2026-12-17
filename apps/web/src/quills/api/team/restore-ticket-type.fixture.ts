import type { RestoreTicketTypeResponse } from "./restore-ticket-type";
export const restoreTicketTypeFixture = {
  ok: (overrides: Partial<RestoreTicketTypeResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        slug: "value",
        category: "customer",
        icon: null,
        color: "value",
        fields: [],
        isDefault: false,
        position: 0,
        intakeVisible: false,
        archived: false,
        ticketCount: 0,
      },
      ...overrides,
    }) satisfies RestoreTicketTypeResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
