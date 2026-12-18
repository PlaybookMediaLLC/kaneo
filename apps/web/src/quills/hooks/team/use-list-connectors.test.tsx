import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listConnectorsFixture } from "../../api/team/list-connectors.fixture";
import { useListConnectors } from "./use-list-connectors";
describe("useListConnectors", () => {
  describeHookContract({
    kind: "query",
    hook: useListConnectors,
    operationId: "listQuillsConnectors",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listConnectorsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
