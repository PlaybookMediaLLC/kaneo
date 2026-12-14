import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { handoffVoiceSession } from "./handoff-voice-session";
import { handoffVoiceSessionFixture } from "./handoff-voice-session.fixture";
describe("handoffVoiceSession", () => {
  describeOperationContract({
    operationId: "handoffQuillsVoiceSession",
    operation: handoffVoiceSession,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        sessionId: "session-id_test_1",
      },
      json: {},
    },
    response: handoffVoiceSessionFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/channels/voice/sessions/session-id_test_1/handoff",
    statuses: [401, 403, 404, 429],
  });
});
