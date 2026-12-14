import type { PostOperatorMessageResponse } from "./post-operator-message";
export const postOperatorMessageFixture = {
  ok: (overrides: Partial<PostOperatorMessageResponse> = {}) =>
    ({
      ...{
        userMessage: {
          id: "id_test_1",
          threadId: "thread_id_test_1",
          role: "user",
          content: "value",
          evidence: [],
          authorPrincipalId: null,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        operatorMessage: {
          id: "id_test_1",
          threadId: "thread_id_test_1",
          role: "user",
          content: "value",
          evidence: [],
          authorPrincipalId: null,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        suggestedProposal: null,
      },
      ...overrides,
    }) satisfies PostOperatorMessageResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
