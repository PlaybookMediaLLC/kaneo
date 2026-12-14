import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listStatusSubscribersFixture } from "../../api/team/list-status-subscribers.fixture";
import { useListStatusSubscribers } from "./use-list-status-subscribers";
describe("useListStatusSubscribers", () => {
  describeHookContract({
    kind: "query",
    hook: useListStatusSubscribers,
    operationId: "listQuillsStatusSubscribers",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listStatusSubscribersFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
