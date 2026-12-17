import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listAssistantDocumentsFixture } from "../../api/team/list-assistant-documents.fixture";
import { useListAssistantDocuments } from "./use-list-assistant-documents";
describe("useListAssistantDocuments", () => {
  describeHookContract({
    kind: "query",
    hook: useListAssistantDocuments,
    operationId: "listQuillsAssistantDocuments",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listAssistantDocumentsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
