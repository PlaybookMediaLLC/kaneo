import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listSnippets } from "./list-snippets";
import { listSnippetsFixture } from "./list-snippets.fixture";
describe("listSnippets", () => {
  describeOperationContract({
    operationId: "listQuillsSnippets",
    operation: listSnippets,
    request: { param: { workspaceId: "workspace_test_1" }, query: {} },
    response: listSnippetsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/snippets",
    statuses: [401, 403, 429],
  });
});
