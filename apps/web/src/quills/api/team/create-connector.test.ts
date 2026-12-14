import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createConnector } from "./create-connector";
import { createConnectorFixture } from "./create-connector.fixture";
describe("createConnector", () => {
  describeOperationContract({
    operationId: "createQuillsConnector",
    operation: createConnector,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", url: "value" },
    },
    response: createConnectorFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/connectors",
    statuses: [400, 401, 403, 409, 429, 502],
  });
});
