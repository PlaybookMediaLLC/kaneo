import type { RevokeConversationShareResponse } from "./revoke-conversation-share";
export const revokeConversationShareFixture = {
  ok: (overrides: Partial<RevokeConversationShareResponse> = {}) =>
    ({
      ...{
        revoked: false,
        shareId: "share_id_test_1",
        revokedPrincipalId: null,
        revokedTeamId: null,
      },
      ...overrides,
    }) satisfies RevokeConversationShareResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
