import type { UpdateAssistantDeclineTopicResponse } from "./update-assistant-decline-topic";
export const updateAssistantDeclineTopicFixture = {
  ok: (overrides: Partial<UpdateAssistantDeclineTopicResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        slug: "value",
        label: "value",
        policy: "quote_only",
        examples: [],
        enabled: false,
        isDefault: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies UpdateAssistantDeclineTopicResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
