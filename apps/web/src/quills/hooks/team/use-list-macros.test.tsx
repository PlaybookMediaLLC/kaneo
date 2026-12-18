import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listMacrosFixture } from "../../api/team/list-macros.fixture";
import { useListMacros } from "./use-list-macros";
describe("useListMacros", () => {
  describeHookContract({
    kind: "query",
    hook: useListMacros,
    operationId: "listQuillsMacros",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listMacrosFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
