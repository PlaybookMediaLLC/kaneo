import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateSnippet } from "./update-snippet";
import { updateSnippetFixture } from "./update-snippet.fixture";
describe("updateSnippet", () => {
  describeOperationContract({
    operationId: "updateQuillsSnippet",
    operation: updateSnippet,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        snippetId: "snippet-id_test_1",
      },
      json: {},
    },
    response: updateSnippetFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/assistant/snippets/snippet-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
