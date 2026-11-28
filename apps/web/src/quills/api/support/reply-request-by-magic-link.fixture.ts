import type { ReplyRequestByMagicLinkResponse } from "./reply-request-by-magic-link";
export const replyRequestByMagicLinkFixture = {
  ok: (overrides: Partial<ReplyRequestByMagicLinkResponse> = {}) =>
    ({
      ...{
        message: {
          id: "id_test_1",
          fromVisitor: false,
          senderType: "visitor",
          authorName: null,
          content: "value",
          attachments: [],
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      },
      ...overrides,
    }) satisfies ReplyRequestByMagicLinkResponse,
  problem: (status: 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
