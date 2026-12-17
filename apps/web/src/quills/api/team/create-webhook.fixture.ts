import type { CreateWebhookResponse } from "./create-webhook";
export const createWebhookFixture = {
  ok: (overrides: Partial<CreateWebhookResponse> = {}) =>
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
        secret: "value",
      },
      ...overrides,
    }) satisfies CreateWebhookResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
