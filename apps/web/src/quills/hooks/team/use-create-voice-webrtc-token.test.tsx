import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { createVoiceWebrtcTokenFixture } from "../../api/team/create-voice-webrtc-token.fixture";
import { useCreateVoiceWebrtcToken } from "./use-create-voice-webrtc-token";
describe("useCreateVoiceWebrtcToken", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateVoiceWebrtcToken,
    operationId: "createQuillsVoiceWebrtcToken",
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: createVoiceWebrtcTokenFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
