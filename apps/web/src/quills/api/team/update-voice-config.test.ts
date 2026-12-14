import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateVoiceConfig } from "./update-voice-config";
import { updateVoiceConfigFixture } from "./update-voice-config.fixture";
describe("updateVoiceConfig", () => {
  describeOperationContract({
    operationId: "updateQuillsVoiceConfig",
    operation: updateVoiceConfig,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { provider: "twilio", enabled: false },
    },
    response: updateVoiceConfigFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/channels/voice/config",
    statuses: [401, 403, 409, 429],
  });
});
