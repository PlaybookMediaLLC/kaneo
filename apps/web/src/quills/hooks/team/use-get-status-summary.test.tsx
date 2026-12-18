import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getStatusSummaryFixture } from "../../api/team/get-status-summary.fixture";
import { useGetStatusSummary } from "./use-get-status-summary";
describe("useGetStatusSummary", () => {
  describeHookContract({
    kind: "query",
    hook: useGetStatusSummary,
    operationId: "getQuillsStatusSummary",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getStatusSummaryFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
