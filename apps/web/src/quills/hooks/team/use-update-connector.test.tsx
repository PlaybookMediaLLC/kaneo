import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateConnectorFixture } from "../../api/team/update-connector.fixture";
import { useUpdateConnector } from "./use-update-connector";
describe("useUpdateConnector", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateConnector,
    operationId: "updateQuillsConnector",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        connectorId: "connector-id_test_1",
      },
      json: {},
    },
    response: updateConnectorFixture.ok(),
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
