import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listSnippetsFixture } from "../../api/team/list-snippets.fixture";
import { useListSnippets } from "./use-list-snippets";
describe("useListSnippets", () => {
  describeHookContract({
    kind: "query",
    hook: useListSnippets,
    operationId: "listQuillsSnippets",
    request: { param: { workspaceId: "workspace_test_1" }, query: {} },
    emptyRequest: { param: { workspaceId: "" }, query: {} },
    response: listSnippetsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
