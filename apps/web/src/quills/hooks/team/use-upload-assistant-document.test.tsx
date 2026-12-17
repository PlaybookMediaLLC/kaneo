import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { uploadAssistantDocumentFixture } from "../../api/team/upload-assistant-document.fixture";
import { useUploadAssistantDocument } from "./use-upload-assistant-document";
describe("useUploadAssistantDocument", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUploadAssistantDocument,
    operationId: "uploadQuillsAssistantDocument",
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
