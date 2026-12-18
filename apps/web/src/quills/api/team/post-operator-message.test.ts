import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { postOperatorMessage } from "./post-operator-message";
import { postOperatorMessageFixture } from "./post-operator-message.fixture";
describe("postOperatorMessage", () => {
  describeOperationContract({
    operationId: "postQuillsOperatorMessage",
    operation: postOperatorMessage,
    request: {
      param: { workspaceId: "workspace_test_1", threadId: "thread-id_test_1" },
      json: { content: "value" },
    },
    response: postOperatorMessageFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/operator/threads/thread-id_test_1/messages",
    statuses: [401, 403, 404, 429],
  });
});
