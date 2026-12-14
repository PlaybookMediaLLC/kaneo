import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteConnector } from "./delete-connector";
import { deleteConnectorFixture } from "./delete-connector.fixture";
describe("deleteConnector", () => {
  describeOperationContract({
    operationId: "deleteQuillsConnector",
    operation: deleteConnector,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        connectorId: "connector-id_test_1",
      },
    },
    response: deleteConnectorFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/assistant/connectors/connector-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
