import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteAssistantDocument } from "./delete-assistant-document";
import { deleteAssistantDocumentFixture } from "./delete-assistant-document.fixture";
describe("deleteAssistantDocument", () => {
  describeOperationContract({
    operationId: "deleteQuillsAssistantDocument",
    operation: deleteAssistantDocument,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        documentId: "document-id_test_1",
      },
    },
    response: deleteAssistantDocumentFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/assistant/documents/document-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
