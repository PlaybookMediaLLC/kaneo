import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createConnectorFixture } from "../../api/team/create-connector.fixture";
import { useCreateConnector } from "./use-create-connector";
describe("useCreateConnector", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateConnector,
    operationId: "createQuillsConnector",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", url: "value" },
    },
    response: createConnectorFixture.ok(),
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
