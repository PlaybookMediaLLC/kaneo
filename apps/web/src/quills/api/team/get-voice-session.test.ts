import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getVoiceSession } from "./get-voice-session";
import { getVoiceSessionFixture } from "./get-voice-session.fixture";
describe("getVoiceSession", () => {
  describeOperationContract({
    operationId: "getQuillsVoiceSession",
    operation: getVoiceSession,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        sessionId: "session-id_test_1",
      },
    },
    response: getVoiceSessionFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/channels/voice/sessions/session-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
