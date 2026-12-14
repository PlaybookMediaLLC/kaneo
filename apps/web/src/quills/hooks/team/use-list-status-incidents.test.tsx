import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listStatusIncidentsFixture } from "../../api/team/list-status-incidents.fixture";
import { useListStatusIncidents } from "./use-list-status-incidents";
describe("useListStatusIncidents", () => {
  describeHookContract({
    kind: "query",
    hook: useListStatusIncidents,
    operationId: "listQuillsStatusIncidents",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listStatusIncidentsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
