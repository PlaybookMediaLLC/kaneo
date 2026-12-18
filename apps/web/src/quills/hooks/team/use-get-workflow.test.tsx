import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { useGetWorkflow } from "./use-get-workflow";
describe("useGetWorkflow", () => {
  describeHookContract({
    kind: "query",
    hook: useGetWorkflow,
    operationId: "getQuillsWorkflow",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", workflowId: "workflow-id_test_1" },
    },
    response: getWorkflowFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
