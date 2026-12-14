import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listAssistantReleasesFixture } from "../../api/team/list-assistant-releases.fixture";
import { useListAssistantReleases } from "./use-list-assistant-releases";
describe("useListAssistantReleases", () => {
  describeHookContract({
    kind: "query",
    hook: useListAssistantReleases,
    operationId: "listQuillsAssistantReleases",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listAssistantReleasesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
