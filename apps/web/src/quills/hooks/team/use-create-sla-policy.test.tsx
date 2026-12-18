import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createSlaPolicyFixture } from "../../api/team/create-sla-policy.fixture";
import { useCreateSlaPolicy } from "./use-create-sla-policy";
describe("useCreateSlaPolicy", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateSlaPolicy,
    operationId: "createQuillsSlaPolicy",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value" },
    },
    response: createSlaPolicyFixture.ok(),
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
