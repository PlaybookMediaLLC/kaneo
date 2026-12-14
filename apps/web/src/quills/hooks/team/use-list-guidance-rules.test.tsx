import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listGuidanceRulesFixture } from "../../api/team/list-guidance-rules.fixture";
import { useListGuidanceRules } from "./use-list-guidance-rules";
describe("useListGuidanceRules", () => {
  describeHookContract({
    kind: "query",
    hook: useListGuidanceRules,
    operationId: "listQuillsGuidanceRules",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listGuidanceRulesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
