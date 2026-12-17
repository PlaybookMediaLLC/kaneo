import type { GetMyTicketStageLabelsResponse } from "./get-my-ticket-stage-labels";
export const getMyTicketStageLabelsFixture = {
  ok: (overrides: Partial<GetMyTicketStageLabelsResponse> = {}) =>
    ({
      ...{
        received: "value",
        in_progress: "value",
        awaiting_requester: "value",
        resolved: "value",
      },
      ...overrides,
    }) satisfies GetMyTicketStageLabelsResponse,
  problem: (status: 401 | 403 | 404) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
