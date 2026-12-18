import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listAssistantDocuments } from "./list-assistant-documents";
import { listAssistantDocumentsFixture } from "./list-assistant-documents.fixture";
describe("listAssistantDocuments", () => {
  describeOperationContract({
    operationId: "listQuillsAssistantDocuments",
    operation: listAssistantDocuments,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listAssistantDocumentsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/documents",
    statuses: [401, 403, 429],
  });
});
