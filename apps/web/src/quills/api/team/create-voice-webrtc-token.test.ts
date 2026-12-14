import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createVoiceWebrtcToken } from "./create-voice-webrtc-token";
import { createVoiceWebrtcTokenFixture } from "./create-voice-webrtc-token.fixture";
describe("createVoiceWebrtcToken", () => {
  describeOperationContract({
    operationId: "createQuillsVoiceWebrtcToken",
    operation: createVoiceWebrtcToken,
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: createVoiceWebrtcTokenFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/channels/voice/webrtc-token",
    statuses: [401, 403, 429],
  });
});
