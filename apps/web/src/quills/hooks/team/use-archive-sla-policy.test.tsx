import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { archiveSlaPolicyFixture } from "../../api/team/archive-sla-policy.fixture";
import { useArchiveSlaPolicy } from "./use-archive-sla-policy";
describe("useArchiveSlaPolicy", () => {
  describeHookContract({
    kind: "mutation",
    hook: useArchiveSlaPolicy,
    operationId: "archiveQuillsSlaPolicy",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        slaPolicyId: "sla-policy-id_test_1",
      },
    },
    response: archiveSlaPolicyFixture.ok(),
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
