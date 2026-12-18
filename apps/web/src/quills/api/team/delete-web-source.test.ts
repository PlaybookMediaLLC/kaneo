import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteWebSource } from "./delete-web-source";
import { deleteWebSourceFixture } from "./delete-web-source.fixture";
describe("deleteWebSource", () => {
  describeOperationContract({
    operationId: "deleteQuillsWebSource",
    operation: deleteWebSource,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webSourceId: "web-source-id_test_1",
      },
    },
    response: deleteWebSourceFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/assistant/web-sources/web-source-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
