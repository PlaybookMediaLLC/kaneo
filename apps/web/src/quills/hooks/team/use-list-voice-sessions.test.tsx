import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listVoiceSessionsFixture } from "../../api/team/list-voice-sessions.fixture";
import { useListVoiceSessions } from "./use-list-voice-sessions";
describe("useListVoiceSessions", () => {
  describeHookContract({
    kind: "query",
    hook: useListVoiceSessions,
    operationId: "listQuillsVoiceSessions",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listVoiceSessionsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
