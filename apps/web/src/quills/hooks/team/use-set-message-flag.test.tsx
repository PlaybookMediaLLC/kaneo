import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { setMessageFlagFixture } from "../../api/team/set-message-flag.fixture";
import { useSetMessageFlag } from "./use-set-message-flag";
describe("useSetMessageFlag", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSetMessageFlag,
    operationId: "setQuillsMessageFlag",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: setMessageFlagFixture.ok(),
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
