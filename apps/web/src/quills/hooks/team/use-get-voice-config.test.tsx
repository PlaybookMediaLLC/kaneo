import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getVoiceConfigFixture } from "../../api/team/get-voice-config.fixture";
import { useGetVoiceConfig } from "./use-get-voice-config";
describe("useGetVoiceConfig", () => {
  describeHookContract({
    kind: "query",
    hook: useGetVoiceConfig,
    operationId: "getQuillsVoiceConfig",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getVoiceConfigFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
