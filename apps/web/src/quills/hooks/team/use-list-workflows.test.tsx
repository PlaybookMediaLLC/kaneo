import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listWorkflowsFixture } from "../../api/team/list-workflows.fixture";
import { useListWorkflows } from "./use-list-workflows";
describe("useListWorkflows", () => {
  describeHookContract({
    kind: "query",
    hook: useListWorkflows,
    operationId: "listQuillsWorkflows",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listWorkflowsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
