import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getVoiceSessionFixture } from "../../api/team/get-voice-session.fixture";
import { useGetVoiceSession } from "./use-get-voice-session";
describe("useGetVoiceSession", () => {
  describeHookContract({
    kind: "query",
    hook: useGetVoiceSession,
    operationId: "getQuillsVoiceSession",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        sessionId: "session-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", sessionId: "session-id_test_1" },
    },
    response: getVoiceSessionFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
