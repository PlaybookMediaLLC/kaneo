import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listSlaPoliciesFixture } from "../../api/team/list-sla-policies.fixture";
import { useListSlaPolicies } from "./use-list-sla-policies";
describe("useListSlaPolicies", () => {
  describeHookContract({
    kind: "query",
    hook: useListSlaPolicies,
    operationId: "listQuillsSlaPolicies",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listSlaPoliciesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
