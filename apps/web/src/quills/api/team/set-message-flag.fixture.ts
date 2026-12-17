import type { SetMessageFlagResponse } from "./set-message-flag";
export const setMessageFlagFixture = {
  ok: (overrides: Partial<SetMessageFlagResponse> = {}) =>
    ({
      ...{ messageId: "message_id_test_1", flaggedAt: null },
      ...overrides,
    }) satisfies SetMessageFlagResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
