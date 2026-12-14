import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listMessagingChannels } from "./list-messaging-channels";
import { listMessagingChannelsFixture } from "./list-messaging-channels.fixture";
describe("listMessagingChannels", () => {
  describeOperationContract({
    operationId: "listQuillsMessagingChannels",
    operation: listMessagingChannels,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listMessagingChannelsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/channels/messaging",
    statuses: [401, 403, 429],
  });
});
