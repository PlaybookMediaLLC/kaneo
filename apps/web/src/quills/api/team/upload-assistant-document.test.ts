import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { uploadAssistantDocument } from "./upload-assistant-document";
import { uploadAssistantDocumentFixture } from "./upload-assistant-document.fixture";
describe("uploadAssistantDocument", () => {
  describeOperationContract({
    operationId: "uploadQuillsAssistantDocument",
    operation: uploadAssistantDocument,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        title: "value",
        fileName: "value",
        mimeType: "text/plain",
        content: "value",
      },
    },
    response: uploadAssistantDocumentFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/documents",
    statuses: [401, 403, 409, 429],
  });
});
