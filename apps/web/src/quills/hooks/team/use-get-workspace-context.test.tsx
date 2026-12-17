import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getWorkspaceContextFixture } from "../../api/team/get-workspace-context.fixture";
import { useGetWorkspaceContext } from "./use-get-workspace-context";
describe("useGetWorkspaceContext", () => {
  describeHookContract({
    kind: "query",
    hook: useGetWorkspaceContext,
    operationId: "getQuillsWorkspaceContext",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getWorkspaceContextFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
