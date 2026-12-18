import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listRunnableWorkflowsFixture } from "../../api/team/list-runnable-workflows.fixture";
import { useListRunnableWorkflows } from "./use-list-runnable-workflows";
describe("useListRunnableWorkflows", () => {
  describeHookContract({
    kind: "query",
    hook: useListRunnableWorkflows,
    operationId: "listQuillsRunnableWorkflows",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listRunnableWorkflowsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
