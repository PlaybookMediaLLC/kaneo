import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listMessagingChannelsFixture } from "../../api/team/list-messaging-channels.fixture";
import { useListMessagingChannels } from "./use-list-messaging-channels";
describe("useListMessagingChannels", () => {
  describeHookContract({
    kind: "query",
    hook: useListMessagingChannels,
    operationId: "listQuillsMessagingChannels",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listMessagingChannelsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
