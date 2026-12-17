import type { UpdateWebhookResponse } from "./update-webhook";
export const updateWebhookFixture = {
  ok: (overrides: Partial<UpdateWebhookResponse> = {}) =>
    ({
      ...{
        webhook: {
          id: "id_test_1",
          url: "value",
          events: [],
          boardIds: null,
          status: "active",
          failureCount: 0,
          lastError: null,
          lastTriggeredAt: null,
          createdAt: "value",
          updatedAt: "value",
        },
      },
      ...overrides,
    }) satisfies UpdateWebhookResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
