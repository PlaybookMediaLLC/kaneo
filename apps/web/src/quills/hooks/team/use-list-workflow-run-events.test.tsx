import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listWorkflowRunEventsFixture } from "../../api/team/list-workflow-run-events.fixture";
import { useListWorkflowRunEvents } from "./use-list-workflow-run-events";
describe("useListWorkflowRunEvents", () => {
  describeHookContract({
    kind: "query",
    hook: useListWorkflowRunEvents,
    operationId: "listQuillsWorkflowRunEvents",
    request: {
      param: { workspaceId: "workspace_test_1", runId: "run-id_test_1" },
    },
    emptyRequest: { param: { workspaceId: "", runId: "run-id_test_1" } },
    response: listWorkflowRunEventsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
