import type { CreateOperatorThreadResponse } from "./create-operator-thread";
export const createOperatorThreadFixture = {
  ok: (overrides: Partial<CreateOperatorThreadResponse> = {}) =>
    ({
      ...{
        thread: {
          id: "id_test_1",
          title: "value",
          source: "web",
          externalChannelRef: null,
          createdByPrincipalId: null,
          lastMessageAt: "2026-01-01T00:00:00.000Z",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
        messages: [],
        suggestedProposal: null,
      },
      ...overrides,
    }) satisfies CreateOperatorThreadResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
