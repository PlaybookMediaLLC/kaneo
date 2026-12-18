import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { upsertMessagingChannel } from "./upsert-messaging-channel";
import { upsertMessagingChannelFixture } from "./upsert-messaging-channel.fixture";
describe("upsertMessagingChannel", () => {
  describeOperationContract({
    operationId: "upsertQuillsMessagingChannel",
    operation: upsertMessagingChannel,
    request: {
      param: { workspaceId: "workspace_test_1", channel: "value" },
      json: {},
    },
    response: upsertMessagingChannelFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/channels/messaging/value",
    statuses: [401, 403, 409, 429],
  });
});
