import type { GetTicketStageLabelsResponse } from "./get-ticket-stage-labels";
export const getTicketStageLabelsFixture = {
  ok: (overrides: Partial<GetTicketStageLabelsResponse> = {}) =>
    ({
      ...{
        received: "value",
        in_progress: "value",
        awaiting_requester: "value",
        resolved: "value",
      },
      ...overrides,
    }) satisfies GetTicketStageLabelsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
