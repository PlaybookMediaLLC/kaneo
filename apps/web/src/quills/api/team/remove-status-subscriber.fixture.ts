import type { RemoveStatusSubscriberResponse } from "./remove-status-subscriber";
export const removeStatusSubscriberFixture = {
  ok: (overrides: Partial<RemoveStatusSubscriberResponse> = {}) =>
    ({
      ...{ principalId: "principal_id_test_1", removed: false },
      ...overrides,
    }) satisfies RemoveStatusSubscriberResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
