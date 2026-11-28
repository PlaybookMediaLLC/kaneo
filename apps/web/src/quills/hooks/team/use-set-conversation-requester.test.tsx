import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { setConversationRequesterFixture } from "../../api/team/set-conversation-requester.fixture";
import { useSetConversationRequester } from "./use-set-conversation-requester";
describe("useSetConversationRequester", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSetConversationRequester,
    operationId: "setQuillsConversationRequester",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: { email: "person@example.test" },
    },
    response: setConversationRequesterFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getConversation",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversations",
      ),
    ],
  });
});
