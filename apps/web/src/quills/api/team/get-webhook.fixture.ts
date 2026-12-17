import type { GetWebhookResponse } from "./get-webhook";
export const getWebhookFixture = {
  ok: (overrides: Partial<GetWebhookResponse> = {}) =>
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
    }) satisfies GetWebhookResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
