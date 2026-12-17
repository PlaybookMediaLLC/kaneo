import type { UploadAssistantPdfDocumentResponse } from "./upload-assistant-pdf-document";
export const uploadAssistantPdfDocumentFixture = {
  ok: (overrides: Partial<UploadAssistantPdfDocumentResponse> = {}) =>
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
    }) satisfies UploadAssistantPdfDocumentResponse,
  problem: (status: 400 | 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
