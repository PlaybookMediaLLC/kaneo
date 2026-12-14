import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getOperatorOverviewFixture } from "../../api/team/get-operator-overview.fixture";
import { useGetOperatorOverview } from "./use-get-operator-overview";
describe("useGetOperatorOverview", () => {
  describeHookContract({
    kind: "query",
    hook: useGetOperatorOverview,
    operationId: "getQuillsOperatorOverview",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getOperatorOverviewFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
