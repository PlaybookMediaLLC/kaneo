import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateConnector } from "./update-connector";
import { updateConnectorFixture } from "./update-connector.fixture";
describe("updateConnector", () => {
  describeOperationContract({
    operationId: "updateQuillsConnector",
    operation: updateConnector,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        connectorId: "connector-id_test_1",
      },
      json: {},
    },
    response: updateConnectorFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/assistant/connectors/connector-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
