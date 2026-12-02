import type { ReconnectMailboxResponse } from "./reconnect-mailbox";
export const reconnectMailboxFixture = {
  ok: (overrides: Partial<ReconnectMailboxResponse> = {}) =>
    ({
      ...{ authUrl: "value" },
      ...overrides,
    }) satisfies ReconnectMailboxResponse,
  problem: (status: 400 | 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
