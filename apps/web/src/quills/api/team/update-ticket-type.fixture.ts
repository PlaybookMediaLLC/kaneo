import type { UpdateTicketTypeResponse } from "./update-ticket-type";
export const updateTicketTypeFixture = {
  ok: (overrides: Partial<UpdateTicketTypeResponse> = {}) =>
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
    }) satisfies UpdateTicketTypeResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
