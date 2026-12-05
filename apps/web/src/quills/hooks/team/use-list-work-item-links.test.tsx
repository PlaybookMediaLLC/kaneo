import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listWorkItemLinksFixture } from "../../api/team/list-work-item-links.fixture";
import { useListWorkItemLinks } from "./use-list-work-item-links";
describe("useListWorkItemLinks", () => {
  describeHookContract({
    kind: "query",
    hook: useListWorkItemLinks,
    operationId: "listQuillsWorkItemLinks",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listWorkItemLinksFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
