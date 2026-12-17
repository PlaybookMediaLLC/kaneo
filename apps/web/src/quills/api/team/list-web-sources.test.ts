import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listWebSources } from "./list-web-sources";
import { listWebSourcesFixture } from "./list-web-sources.fixture";
describe("listWebSources", () => {
  describeOperationContract({
    operationId: "listQuillsWebSources",
    operation: listWebSources,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listWebSourcesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/web-sources",
    statuses: [401, 403, 429],
  });
});
