import type { ConnectImapMailboxResponse } from "./connect-imap-mailbox";
export const connectImapMailboxFixture = {
  ok: (overrides: Partial<ConnectImapMailboxResponse> = {}) =>
    ({
      ...{
        mailbox: {
          id: "id_test_1",
          provider: "gmail",
          accountKind: "shared",
          ownerPrincipalId: null,
          owningTeamId: null,
          emailAddress: "value",
          displayName: null,
          aliases: [],
          status: "active",
          aiEnabled: false,
          lastSyncedAt: null,
          lastInboundAt: null,
          nextPollAt: null,
          syncStallAlertMinutes: null,
          noInboundAlertMinutes: null,
          noInboundRespectOfficeHours: false,
          lastErrorCode: null,
          consecutiveFailures: 0,
          disconnectedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      },
      ...overrides,
    }) satisfies ConnectImapMailboxResponse,
  problem: (status: 400 | 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
