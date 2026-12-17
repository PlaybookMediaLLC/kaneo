import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { setWebSourceEnabled } from "./set-web-source-enabled";
import { setWebSourceEnabledFixture } from "./set-web-source-enabled.fixture";
describe("setWebSourceEnabled", () => {
  describeOperationContract({
    operationId: "setQuillsWebSourceEnabled",
    operation: setWebSourceEnabled,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webSourceId: "web-source-id_test_1",
      },
      json: { enabled: false },
    },
    response: setWebSourceEnabledFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/assistant/web-sources/web-source-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
