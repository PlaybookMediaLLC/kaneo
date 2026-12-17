import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteSnippetFixture } from "../../api/team/delete-snippet.fixture";
import { useDeleteSnippet } from "./use-delete-snippet";
describe("useDeleteSnippet", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteSnippet,
    operationId: "deleteQuillsSnippet",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        snippetId: "snippet-id_test_1",
      },
    },
    response: deleteSnippetFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listSnippets",
      ),
    ],
  });
});
