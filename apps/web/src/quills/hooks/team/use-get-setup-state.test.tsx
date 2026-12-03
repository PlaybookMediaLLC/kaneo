import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getSetupStateFixture } from "../../api/team/get-setup-state.fixture";
import { useGetSetupState } from "./use-get-setup-state";
describe("useGetSetupState", () => {
  describeHookContract({
    kind: "query",
    hook: useGetSetupState,
    operationId: "getQuillsSetupState",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getSetupStateFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
