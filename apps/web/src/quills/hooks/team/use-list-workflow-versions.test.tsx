import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listWorkflowVersionsFixture } from "../../api/team/list-workflow-versions.fixture";
import { useListWorkflowVersions } from "./use-list-workflow-versions";
describe("useListWorkflowVersions", () => {
  describeHookContract({
    kind: "query",
    hook: useListWorkflowVersions,
    operationId: "listQuillsWorkflowVersions",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", workflowId: "workflow-id_test_1" },
    },
    response: listWorkflowVersionsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
