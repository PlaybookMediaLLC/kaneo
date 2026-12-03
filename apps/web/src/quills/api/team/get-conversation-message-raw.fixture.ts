import type { GetConversationMessageRawResponse } from "./get-conversation-message-raw";
export const getConversationMessageRawFixture = {
  ok: (overrides: Partial<GetConversationMessageRawResponse> = {}) =>
    ({
      ...{
        fileId: "file_id_test_1",
        filename: "value",
        size: 0,
        contentType: "value",
        downloadUrl: "value",
        downloadExpiresAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies GetConversationMessageRawResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
