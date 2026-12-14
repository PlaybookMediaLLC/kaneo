import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getAssistantChannelsFixture } from "../../api/team/get-assistant-channels.fixture";
import { useGetAssistantChannels } from "./use-get-assistant-channels";
describe("useGetAssistantChannels", () => {
  describeHookContract({
    kind: "query",
    hook: useGetAssistantChannels,
    operationId: "getQuillsAssistantChannels",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getAssistantChannelsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
