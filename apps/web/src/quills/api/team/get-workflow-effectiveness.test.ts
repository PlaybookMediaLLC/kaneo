import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getWorkflowEffectiveness } from "./get-workflow-effectiveness";
import { getWorkflowEffectivenessFixture } from "./get-workflow-effectiveness.fixture";
describe("getWorkflowEffectiveness", () => {
  describeOperationContract({
    operationId: "getQuillsWorkflowEffectiveness",
    operation: getWorkflowEffectiveness,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getWorkflowEffectivenessFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/automation/effectiveness",
    statuses: [401, 403, 429],
  });
});
