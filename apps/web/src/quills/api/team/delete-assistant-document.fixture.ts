import type { DeleteAssistantDocumentResponse } from "./delete-assistant-document";
export const deleteAssistantDocumentFixture = {
  ok: (overrides: Partial<DeleteAssistantDocumentResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteAssistantDocumentResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
