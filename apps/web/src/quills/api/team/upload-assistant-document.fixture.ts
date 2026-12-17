import type { UploadAssistantDocumentResponse } from "./upload-assistant-document";
export const uploadAssistantDocumentFixture = {
  ok: (overrides: Partial<UploadAssistantDocumentResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        title: "value",
        fileName: "value",
        mimeType: "value",
        characters: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies UploadAssistantDocumentResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
