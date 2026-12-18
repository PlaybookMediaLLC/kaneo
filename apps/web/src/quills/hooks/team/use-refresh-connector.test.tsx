import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { refreshConnectorFixture } from "../../api/team/refresh-connector.fixture";
import { useRefreshConnector } from "./use-refresh-connector";
describe("useRefreshConnector", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRefreshConnector,
    operationId: "refreshQuillsConnector",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        connectorId: "connector-id_test_1",
      },
    },
    response: refreshConnectorFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConnectors",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getConnector",
      ),
    ],
  });
});
