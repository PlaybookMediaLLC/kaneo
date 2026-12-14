import type { ListAssistantPendingActionsResponse } from "./list-assistant-pending-actions";
export const listAssistantPendingActionsFixture = {
  ok: (overrides: Partial<ListAssistantPendingActionsResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ListAssistantPendingActionsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
