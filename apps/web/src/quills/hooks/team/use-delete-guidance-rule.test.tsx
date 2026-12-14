import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteGuidanceRuleFixture } from "../../api/team/delete-guidance-rule.fixture";
import { useDeleteGuidanceRule } from "./use-delete-guidance-rule";
describe("useDeleteGuidanceRule", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteGuidanceRule,
    operationId: "deleteQuillsGuidanceRule",
    request: {
      param: { workspaceId: "workspace_test_1", ruleId: "rule-id_test_1" },
    },
    response: deleteGuidanceRuleFixture.ok(),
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
