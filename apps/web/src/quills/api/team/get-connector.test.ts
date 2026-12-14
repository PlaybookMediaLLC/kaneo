import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getConnector } from "./get-connector";
import { getConnectorFixture } from "./get-connector.fixture";
describe("getConnector", () => {
  describeOperationContract({
    operationId: "getQuillsConnector",
    operation: getConnector,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        connectorId: "connector-id_test_1",
      },
    },
    response: getConnectorFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/connectors/connector-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
