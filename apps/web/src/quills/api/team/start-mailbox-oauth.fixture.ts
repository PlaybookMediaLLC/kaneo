import type { StartMailboxOAuthResponse } from "./start-mailbox-oauth";
export const startMailboxOAuthFixture = {
  ok: (overrides: Partial<StartMailboxOAuthResponse> = {}) =>
    ({
      ...{ authUrl: "value" },
      ...overrides,
    }) satisfies StartMailboxOAuthResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
