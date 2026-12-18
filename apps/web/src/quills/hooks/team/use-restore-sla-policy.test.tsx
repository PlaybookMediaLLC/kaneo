import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { restoreSlaPolicyFixture } from "../../api/team/restore-sla-policy.fixture";
import { useRestoreSlaPolicy } from "./use-restore-sla-policy";
describe("useRestoreSlaPolicy", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRestoreSlaPolicy,
    operationId: "restoreQuillsSlaPolicy",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        slaPolicyId: "sla-policy-id_test_1",
      },
    },
    response: restoreSlaPolicyFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listSlaPolicies",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listSlaPolicyOptions",
      ),
    ],
  });
});
