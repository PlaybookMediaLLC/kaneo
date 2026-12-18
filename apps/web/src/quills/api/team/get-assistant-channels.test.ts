import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getAssistantChannels } from "./get-assistant-channels";
import { getAssistantChannelsFixture } from "./get-assistant-channels.fixture";
describe("getAssistantChannels", () => {
  describeOperationContract({
    operationId: "getQuillsAssistantChannels",
    operation: getAssistantChannels,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getAssistantChannelsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/channels",
    statuses: [401, 403, 429],
  });
});
