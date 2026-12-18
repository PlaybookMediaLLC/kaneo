import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { startConnectorOAuth } from "./start-connector-oauth";
import { startConnectorOAuthFixture } from "./start-connector-oauth.fixture";
describe("startConnectorOAuth", () => {
  describeOperationContract({
    operationId: "startQuillsConnectorOAuth",
    operation: startConnectorOAuth,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        connectorId: "connector-id_test_1",
      },
    },
    response: startConnectorOAuthFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/connectors/connector-id_test_1/oauth",
    statuses: [400, 401, 403, 404, 409, 429, 502],
  });
});
