import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteMessagingChannelFixture } from "../../api/team/delete-messaging-channel.fixture";
import { useDeleteMessagingChannel } from "./use-delete-messaging-channel";
describe("useDeleteMessagingChannel", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteMessagingChannel,
    operationId: "deleteQuillsMessagingChannel",
    request: { param: { workspaceId: "workspace_test_1", channel: "value" } },
    response: deleteMessagingChannelFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listMessagingChannels",
      ),
    ],
  });
});
