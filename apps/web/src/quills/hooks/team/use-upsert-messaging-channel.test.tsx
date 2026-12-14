import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { upsertMessagingChannelFixture } from "../../api/team/upsert-messaging-channel.fixture";
import { useUpsertMessagingChannel } from "./use-upsert-messaging-channel";
describe("useUpsertMessagingChannel", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpsertMessagingChannel,
    operationId: "upsertQuillsMessagingChannel",
    request: {
      param: { workspaceId: "workspace_test_1", channel: "value" },
      json: {},
    },
    response: upsertMessagingChannelFixture.ok(),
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
