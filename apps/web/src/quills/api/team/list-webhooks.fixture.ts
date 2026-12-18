import type { ListWebhooksResponse } from "./list-webhooks";
export const listWebhooksFixture = {
  ok: (overrides: Partial<ListWebhooksResponse> = {}) =>
    ({
      ...{ webhooks: [], availableEvents: [] },
      ...overrides,
    }) satisfies ListWebhooksResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
