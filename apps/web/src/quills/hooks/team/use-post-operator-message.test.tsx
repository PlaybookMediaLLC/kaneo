import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { postOperatorMessageFixture } from "../../api/team/post-operator-message.fixture";
import { usePostOperatorMessage } from "./use-post-operator-message";
describe("usePostOperatorMessage", () => {
  describeHookContract({
    kind: "mutation",
    hook: usePostOperatorMessage,
    operationId: "postQuillsOperatorMessage",
    request: {
      param: { workspaceId: "workspace_test_1", threadId: "thread-id_test_1" },
      json: { content: "value" },
    },
    response: postOperatorMessageFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getOperatorThread",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listOperatorThreads",
      ),
    ],
  });
});
