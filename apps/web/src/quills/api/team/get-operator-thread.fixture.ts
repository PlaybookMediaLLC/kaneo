import type { GetOperatorThreadResponse } from "./get-operator-thread";
export const getOperatorThreadFixture = {
  ok: (overrides: Partial<GetOperatorThreadResponse> = {}) =>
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
        proposals: [],
      },
      ...overrides,
    }) satisfies GetOperatorThreadResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
