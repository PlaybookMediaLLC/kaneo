import type { DisconnectMailboxResponse } from "./disconnect-mailbox";
export const disconnectMailboxFixture = {
  ok: (overrides: Partial<DisconnectMailboxResponse> = {}) =>
    ({
      ...{ disconnected: false, mailboxId: "mailbox_id_test_1" },
      ...overrides,
    }) satisfies DisconnectMailboxResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
