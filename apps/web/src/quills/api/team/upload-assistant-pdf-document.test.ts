import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { uploadAssistantPdfDocument } from "./upload-assistant-pdf-document";
import { uploadAssistantPdfDocumentFixture } from "./upload-assistant-pdf-document.fixture";
describe("uploadAssistantPdfDocument", () => {
  describeOperationContract({
    operationId: "uploadQuillsAssistantPdfDocument",
    operation: uploadAssistantPdfDocument,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        key: "value",
        contentType: "value",
        size: 0,
        title: "value",
        fileName: "value",
      },
    },
    response: uploadAssistantPdfDocumentFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/documents/pdf",
    statuses: [400, 401, 403, 404, 409, 429],
  });
});
