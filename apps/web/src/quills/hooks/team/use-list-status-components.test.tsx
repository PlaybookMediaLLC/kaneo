import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listStatusComponentsFixture } from "../../api/team/list-status-components.fixture";
import { useListStatusComponents } from "./use-list-status-components";
describe("useListStatusComponents", () => {
  describeHookContract({
    kind: "query",
    hook: useListStatusComponents,
    operationId: "listQuillsStatusComponents",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listStatusComponentsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
