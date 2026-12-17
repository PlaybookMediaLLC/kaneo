import type { ArchiveTicketTypeResponse } from "./archive-ticket-type";
export const archiveTicketTypeFixture = {
  ok: (overrides: Partial<ArchiveTicketTypeResponse> = {}) =>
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
    }) satisfies ArchiveTicketTypeResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
