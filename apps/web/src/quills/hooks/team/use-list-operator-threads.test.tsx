import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listOperatorThreadsFixture } from "../../api/team/list-operator-threads.fixture";
import { useListOperatorThreads } from "./use-list-operator-threads";
describe("useListOperatorThreads", () => {
  describeHookContract({
    kind: "query",
    hook: useListOperatorThreads,
    operationId: "listQuillsOperatorThreads",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listOperatorThreadsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
