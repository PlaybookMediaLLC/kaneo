import type { ListTicketTypesResponse } from "./list-ticket-types";
export const listTicketTypesFixture = {
  ok: (overrides: Partial<ListTicketTypesResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListTicketTypesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
