import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteMessagingChannel } from "./delete-messaging-channel";
import { deleteMessagingChannelFixture } from "./delete-messaging-channel.fixture";
describe("deleteMessagingChannel", () => {
  describeOperationContract({
    operationId: "deleteQuillsMessagingChannel",
    operation: deleteMessagingChannel,
    request: { param: { workspaceId: "workspace_test_1", channel: "value" } },
    response: deleteMessagingChannelFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/channels/messaging/value",
    statuses: [401, 403, 429],
  });
});
