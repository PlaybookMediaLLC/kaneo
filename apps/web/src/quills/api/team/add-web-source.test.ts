import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { addWebSource } from "./add-web-source";
import { addWebSourceFixture } from "./add-web-source.fixture";
describe("addWebSource", () => {
  describeOperationContract({
    operationId: "addQuillsWebSource",
    operation: addWebSource,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { url: "value" },
    },
    response: addWebSourceFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/web-sources",
    statuses: [401, 403, 409, 429],
  });
});
