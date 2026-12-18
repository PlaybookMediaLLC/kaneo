import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listWorkflowRunsFixture } from "../../api/team/list-workflow-runs.fixture";
import { useListWorkflowRuns } from "./use-list-workflow-runs";
describe("useListWorkflowRuns", () => {
  describeHookContract({
    kind: "query",
    hook: useListWorkflowRuns,
    operationId: "listQuillsWorkflowRuns",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", workflowId: "workflow-id_test_1" },
    },
    response: listWorkflowRunsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
