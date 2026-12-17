import type { UpdateConversationViewResponse } from "./update-conversation-view";
export const updateConversationViewFixture = {
  ok: (overrides: Partial<UpdateConversationViewResponse> = {}) =>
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
    }) satisfies UpdateConversationViewResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
