import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getVoiceConfig } from "./get-voice-config";
import { getVoiceConfigFixture } from "./get-voice-config.fixture";
describe("getVoiceConfig", () => {
  describeOperationContract({
    operationId: "getQuillsVoiceConfig",
    operation: getVoiceConfig,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getVoiceConfigFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/channels/voice/config",
    statuses: [401, 403, 429],
  });
});
