import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteConnectorFixture } from "../../api/team/delete-connector.fixture";
import { useDeleteConnector } from "./use-delete-connector";
describe("useDeleteConnector", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteConnector,
    operationId: "deleteQuillsConnector",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        connectorId: "connector-id_test_1",
      },
    },
    response: deleteConnectorFixture.ok(),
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
