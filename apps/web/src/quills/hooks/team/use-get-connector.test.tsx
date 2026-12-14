import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getConnectorFixture } from "../../api/team/get-connector.fixture";
import { useGetConnector } from "./use-get-connector";
describe("useGetConnector", () => {
  describeHookContract({
    kind: "query",
    hook: useGetConnector,
    operationId: "getQuillsConnector",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        connectorId: "connector-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", connectorId: "connector-id_test_1" },
    },
    response: getConnectorFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
