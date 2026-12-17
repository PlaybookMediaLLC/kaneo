import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { removeMessageFlagFixture } from "../../api/team/remove-message-flag.fixture";
import { useRemoveMessageFlag } from "./use-remove-message-flag";
describe("useRemoveMessageFlag", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRemoveMessageFlag,
    operationId: "removeQuillsMessageFlag",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: removeMessageFlagFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversationMessages",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listFlaggedMessages",
      ),
    ],
  });
});
