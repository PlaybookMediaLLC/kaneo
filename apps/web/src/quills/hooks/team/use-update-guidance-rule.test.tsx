import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateGuidanceRuleFixture } from "../../api/team/update-guidance-rule.fixture";
import { useUpdateGuidanceRule } from "./use-update-guidance-rule";
describe("useUpdateGuidanceRule", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateGuidanceRule,
    operationId: "updateQuillsGuidanceRule",
    request: {
      param: { workspaceId: "workspace_test_1", ruleId: "rule-id_test_1" },
      json: {},
    },
    response: updateGuidanceRuleFixture.ok(),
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
