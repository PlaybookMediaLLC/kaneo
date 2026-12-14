import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getWorkflowEffectivenessFixture } from "../../api/team/get-workflow-effectiveness.fixture";
import { useGetWorkflowEffectiveness } from "./use-get-workflow-effectiveness";
describe("useGetWorkflowEffectiveness", () => {
  describeHookContract({
    kind: "query",
    hook: useGetWorkflowEffectiveness,
    operationId: "getQuillsWorkflowEffectiveness",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getWorkflowEffectivenessFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
