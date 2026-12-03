import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listMailboxesFixture } from "../../api/team/list-mailboxes.fixture";
import { useListMailboxes } from "./use-list-mailboxes";
describe("useListMailboxes", () => {
  describeHookContract({
    kind: "query",
    hook: useListMailboxes,
    operationId: "listQuillsMailboxes",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listMailboxesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
