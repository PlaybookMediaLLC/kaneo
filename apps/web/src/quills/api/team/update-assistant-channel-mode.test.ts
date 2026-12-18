import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateAssistantChannelMode } from "./update-assistant-channel-mode";
import { updateAssistantChannelModeFixture } from "./update-assistant-channel-mode.fixture";
describe("updateAssistantChannelMode", () => {
  describeOperationContract({
    operationId: "updateQuillsAssistantChannelMode",
    operation: updateAssistantChannelMode,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { channel: "messenger", mode: "off" },
    },
    response: updateAssistantChannelModeFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/assistant/channels",
    statuses: [401, 403, 409, 429],
  });
});
