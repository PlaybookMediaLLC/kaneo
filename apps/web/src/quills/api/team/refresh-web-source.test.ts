import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { refreshWebSource } from "./refresh-web-source";
import { refreshWebSourceFixture } from "./refresh-web-source.fixture";
describe("refreshWebSource", () => {
  describeOperationContract({
    operationId: "refreshQuillsWebSource",
    operation: refreshWebSource,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webSourceId: "web-source-id_test_1",
      },
    },
    response: refreshWebSourceFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/web-sources/web-source-id_test_1/refresh",
    statuses: [401, 403, 404, 429],
  });
});
