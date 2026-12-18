import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteHelpCenterRedirectRuleFixture } from "../../api/team/delete-help-center-redirect-rule.fixture";
import { useDeleteHelpCenterRedirectRule } from "./use-delete-help-center-redirect-rule";
describe("useDeleteHelpCenterRedirectRule", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteHelpCenterRedirectRule,
    operationId: "deleteQuillsHelpCenterRedirectRule",
    request: {
      param: { workspaceId: "workspace_test_1", ruleId: "rule-id_test_1" },
    },
    response: deleteHelpCenterRedirectRuleFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterRedirectRules",
      ),
    ],
  });
});
