import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createGuidanceRuleFixture } from "../../api/team/create-guidance-rule.fixture";
import { useCreateGuidanceRule } from "./use-create-guidance-rule";
describe("useCreateGuidanceRule", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateGuidanceRule,
    operationId: "createQuillsGuidanceRule",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", instruction: "value", agent: "agent" },
    },
    response: createGuidanceRuleFixture.ok(),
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
