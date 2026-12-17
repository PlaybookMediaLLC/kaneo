import type { GetMyTicketFormResponse } from "./get-my-ticket-form";
export const getMyTicketFormFixture = {
  ok: (overrides: Partial<GetMyTicketFormResponse> = {}) =>
    ({ ...{ types: [] }, ...overrides }) satisfies GetMyTicketFormResponse,
  problem: (status: 401 | 403 | 404) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
