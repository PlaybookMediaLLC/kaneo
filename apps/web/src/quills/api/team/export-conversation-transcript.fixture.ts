import type { ExportConversationTranscriptResponse } from "./export-conversation-transcript";
export const exportConversationTranscriptFixture = {
  ok: (overrides: Partial<ExportConversationTranscriptResponse> = {}) =>
    ({
      ...{
        filename: "value",
        mimeType: "text/markdown",
        content: "value",
        truncated: false,
      },
      ...overrides,
    }) satisfies ExportConversationTranscriptResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
