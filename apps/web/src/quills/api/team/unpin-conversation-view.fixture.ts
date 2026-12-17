import type { UnpinConversationViewResponse } from "./unpin-conversation-view";
export const unpinConversationViewFixture = {
  ok: (overrides: Partial<UnpinConversationViewResponse> = {}) =>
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
    }) satisfies UnpinConversationViewResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
