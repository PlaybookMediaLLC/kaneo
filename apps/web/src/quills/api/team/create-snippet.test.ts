import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createSnippet } from "./create-snippet";
import { createSnippetFixture } from "./create-snippet.fixture";
describe("createSnippet", () => {
  describeOperationContract({
    operationId: "createQuillsSnippet",
    operation: createSnippet,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { title: "value", content: "value" },
    },
    response: createSnippetFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/snippets",
    statuses: [401, 403, 409, 429],
  });
});
