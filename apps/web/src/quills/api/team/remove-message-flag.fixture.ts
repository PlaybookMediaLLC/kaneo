import type { RemoveMessageFlagResponse } from "./remove-message-flag";
export const removeMessageFlagFixture = {
  ok: (overrides: Partial<RemoveMessageFlagResponse> = {}) =>
    ({
      ...{ messageId: "message_id_test_1", flaggedAt: null },
      ...overrides,
    }) satisfies RemoveMessageFlagResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
