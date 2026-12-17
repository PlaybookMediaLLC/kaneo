import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { uploadAssistantPdfDocumentFixture } from "../../api/team/upload-assistant-pdf-document.fixture";
import { useUploadAssistantPdfDocument } from "./use-upload-assistant-pdf-document";
describe("useUploadAssistantPdfDocument", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUploadAssistantPdfDocument,
    operationId: "uploadQuillsAssistantPdfDocument",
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
