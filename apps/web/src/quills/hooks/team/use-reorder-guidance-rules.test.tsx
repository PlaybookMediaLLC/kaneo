import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { reorderGuidanceRulesFixture } from "../../api/team/reorder-guidance-rules.fixture";
import { useReorderGuidanceRules } from "./use-reorder-guidance-rules";
describe("useReorderGuidanceRules", () => {
  describeHookContract({
    kind: "mutation",
    hook: useReorderGuidanceRules,
    operationId: "reorderQuillsGuidanceRules",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { ruleIds: [] },
    },
    response: reorderGuidanceRulesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listGuidanceRules",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getGuidanceRuleStats",
      ),
    ],
  });
});
