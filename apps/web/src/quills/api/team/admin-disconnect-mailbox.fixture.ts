import type { AdminDisconnectMailboxResponse } from "./admin-disconnect-mailbox";
export const adminDisconnectMailboxFixture = {
  ok: (overrides: Partial<AdminDisconnectMailboxResponse> = {}) =>
    ({
      ...{ disconnected: false, mailboxId: "mailbox_id_test_1" },
      ...overrides,
    }) satisfies AdminDisconnectMailboxResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
