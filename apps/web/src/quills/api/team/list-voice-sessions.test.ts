import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listVoiceSessions } from "./list-voice-sessions";
import { listVoiceSessionsFixture } from "./list-voice-sessions.fixture";
describe("listVoiceSessions", () => {
  describeOperationContract({
    operationId: "listQuillsVoiceSessions",
    operation: listVoiceSessions,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listVoiceSessionsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/channels/voice/sessions",
    statuses: [401, 403, 429],
  });
});
