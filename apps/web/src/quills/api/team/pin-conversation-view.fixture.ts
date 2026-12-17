import type { PinConversationViewResponse } from "./pin-conversation-view";
export const pinConversationViewFixture = {
  ok: (overrides: Partial<PinConversationViewResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        filters: { rules: [] },
        sort: "recent",
        isShared: false,
        isPinned: false,
        createdByPrincipalId: null,
      },
      ...overrides,
    }) satisfies PinConversationViewResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
