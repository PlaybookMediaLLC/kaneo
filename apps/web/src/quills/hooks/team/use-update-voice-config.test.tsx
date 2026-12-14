import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateVoiceConfigFixture } from "../../api/team/update-voice-config.fixture";
import { useUpdateVoiceConfig } from "./use-update-voice-config";
describe("useUpdateVoiceConfig", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateVoiceConfig,
    operationId: "updateQuillsVoiceConfig",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { provider: "twilio", enabled: false },
    },
    response: updateVoiceConfigFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getVoiceConfig",
      ),
    ],
  });
});
