import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listWorkflowRunEvents } from "./list-workflow-run-events";
import { listWorkflowRunEventsFixture } from "./list-workflow-run-events.fixture";
describe("listWorkflowRunEvents", () => {
  describeOperationContract({
    operationId: "listQuillsWorkflowRunEvents",
    operation: listWorkflowRunEvents,
    request: {
      param: { workspaceId: "workspace_test_1", runId: "run-id_test_1" },
    },
    response: listWorkflowRunEventsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/automation/runs/run-id_test_1/events",
    statuses: [401, 403, 404, 429],
  });
});
