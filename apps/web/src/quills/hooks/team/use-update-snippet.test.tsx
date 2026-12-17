import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateSnippetFixture } from "../../api/team/update-snippet.fixture";
import { useUpdateSnippet } from "./use-update-snippet";
describe("useUpdateSnippet", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateSnippet,
    operationId: "updateQuillsSnippet",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        snippetId: "snippet-id_test_1",
      },
      json: {},
    },
    response: updateSnippetFixture.ok(),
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
