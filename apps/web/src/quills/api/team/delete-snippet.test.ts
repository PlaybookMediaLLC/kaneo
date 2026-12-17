import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteSnippet } from "./delete-snippet";
import { deleteSnippetFixture } from "./delete-snippet.fixture";
describe("deleteSnippet", () => {
  describeOperationContract({
    operationId: "deleteQuillsSnippet",
    operation: deleteSnippet,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        snippetId: "snippet-id_test_1",
      },
    },
    response: deleteSnippetFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/assistant/snippets/snippet-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
