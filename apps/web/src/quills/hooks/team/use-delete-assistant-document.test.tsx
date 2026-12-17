import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteAssistantDocumentFixture } from "../../api/team/delete-assistant-document.fixture";
import { useDeleteAssistantDocument } from "./use-delete-assistant-document";
describe("useDeleteAssistantDocument", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteAssistantDocument,
    operationId: "deleteQuillsAssistantDocument",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        documentId: "document-id_test_1",
      },
    },
    response: deleteAssistantDocumentFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listAssistantDocuments",
      ),
    ],
  });
});
