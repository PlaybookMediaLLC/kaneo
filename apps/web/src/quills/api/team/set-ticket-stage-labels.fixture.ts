import type { SetTicketStageLabelsResponse } from "./set-ticket-stage-labels";
export const setTicketStageLabelsFixture = {
  ok: (overrides: Partial<SetTicketStageLabelsResponse> = {}) =>
    ({
      ...{
        received: "value",
        in_progress: "value",
        awaiting_requester: "value",
        resolved: "value",
      },
      ...overrides,
    }) satisfies SetTicketStageLabelsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
