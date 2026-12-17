import type { DeleteWebhookResponse } from "./delete-webhook";
export const deleteWebhookFixture = {
  ok: (overrides: Partial<DeleteWebhookResponse> = {}) =>
    ({ ...{ deleted: false }, ...overrides }) satisfies DeleteWebhookResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
