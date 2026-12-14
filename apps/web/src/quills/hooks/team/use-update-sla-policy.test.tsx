import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateSlaPolicyFixture } from "../../api/team/update-sla-policy.fixture";
import { useUpdateSlaPolicy } from "./use-update-sla-policy";
describe("useUpdateSlaPolicy", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateSlaPolicy,
    operationId: "updateQuillsSlaPolicy",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        slaPolicyId: "sla-policy-id_test_1",
      },
      json: {},
    },
    response: updateSlaPolicyFixture.ok(),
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
