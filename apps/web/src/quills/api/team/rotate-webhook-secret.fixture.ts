import type { RotateWebhookSecretResponse } from "./rotate-webhook-secret";
export const rotateWebhookSecretFixture = {
  ok: (overrides: Partial<RotateWebhookSecretResponse> = {}) =>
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
    }) satisfies RotateWebhookSecretResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
