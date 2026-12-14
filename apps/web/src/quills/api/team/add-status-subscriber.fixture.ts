import type { AddStatusSubscriberResponse } from "./add-status-subscriber";
export const addStatusSubscriberFixture = {
  ok: (overrides: Partial<AddStatusSubscriberResponse> = {}) =>
    ({
      ...{ principalId: "principal_id_test_1", subscribed: false },
      ...overrides,
    }) satisfies AddStatusSubscriberResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
