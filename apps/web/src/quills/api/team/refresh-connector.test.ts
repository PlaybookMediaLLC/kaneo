import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { refreshConnector } from "./refresh-connector";
import { refreshConnectorFixture } from "./refresh-connector.fixture";
describe("refreshConnector", () => {
  describeOperationContract({
    operationId: "refreshQuillsConnector",
    operation: refreshConnector,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        connectorId: "connector-id_test_1",
      },
    },
    response: refreshConnectorFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/connectors/connector-id_test_1/refresh",
    statuses: [401, 403, 404, 409, 429],
  });
});
