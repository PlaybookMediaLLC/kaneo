import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createSnippetFixture } from "../../api/team/create-snippet.fixture";
import { useCreateSnippet } from "./use-create-snippet";
describe("useCreateSnippet", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateSnippet,
    operationId: "createQuillsSnippet",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { title: "value", content: "value" },
    },
    response: createSnippetFixture.ok(),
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
