import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { handoffVoiceSessionFixture } from "../../api/team/handoff-voice-session.fixture";
import { useHandoffVoiceSession } from "./use-handoff-voice-session";
describe("useHandoffVoiceSession", () => {
  describeHookContract({
    kind: "mutation",
    hook: useHandoffVoiceSession,
    operationId: "handoffQuillsVoiceSession",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        sessionId: "session-id_test_1",
      },
      json: {},
    },
    response: handoffVoiceSessionFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listVoiceSessions",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getVoiceSession",
      ),
    ],
  });
});
