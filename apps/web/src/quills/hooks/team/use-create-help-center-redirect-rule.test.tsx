import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createHelpCenterRedirectRuleFixture } from "../../api/team/create-help-center-redirect-rule.fixture";
import { useCreateHelpCenterRedirectRule } from "./use-create-help-center-redirect-rule";
describe("useCreateHelpCenterRedirectRule", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateHelpCenterRedirectRule,
    operationId: "createQuillsHelpCenterRedirectRule",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        path: "value",
        targetType: "article",
        targetId: "target_id_test_1",
      },
    },
    response: createHelpCenterRedirectRuleFixture.ok(),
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
