import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateAssistantChannelModeFixture } from "../../api/team/update-assistant-channel-mode.fixture";
import { useUpdateAssistantChannelMode } from "./use-update-assistant-channel-mode";
describe("useUpdateAssistantChannelMode", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateAssistantChannelMode,
    operationId: "updateQuillsAssistantChannelMode",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { channel: "messenger", mode: "off" },
    },
    response: updateAssistantChannelModeFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getAssistantChannels",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getAssistantSettings",
      ),
    ],
  });
});
