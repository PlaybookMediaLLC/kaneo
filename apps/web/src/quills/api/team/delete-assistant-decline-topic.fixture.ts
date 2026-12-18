import type { DeleteAssistantDeclineTopicResponse } from "./delete-assistant-decline-topic";
export const deleteAssistantDeclineTopicFixture = {
  ok: (overrides: Partial<DeleteAssistantDeclineTopicResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteAssistantDeclineTopicResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
