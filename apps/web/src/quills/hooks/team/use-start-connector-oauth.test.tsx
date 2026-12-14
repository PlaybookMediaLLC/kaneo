import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { startConnectorOAuthFixture } from "../../api/team/start-connector-oauth.fixture";
import { useStartConnectorOAuth } from "./use-start-connector-oauth";
describe("useStartConnectorOAuth", () => {
  describeHookContract({
    kind: "mutation",
    hook: useStartConnectorOAuth,
    operationId: "startQuillsConnectorOAuth",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        connectorId: "connector-id_test_1",
      },
    },
    response: startConnectorOAuthFixture.ok(),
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
