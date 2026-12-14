import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listConnectors } from "./list-connectors";
import { listConnectorsFixture } from "./list-connectors.fixture";
describe("listConnectors", () => {
  describeOperationContract({
    operationId: "listQuillsConnectors",
    operation: listConnectors,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listConnectorsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/connectors",
    statuses: [401, 403, 429],
  });
});
