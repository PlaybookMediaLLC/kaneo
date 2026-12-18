import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getAssistantReleaseFixture } from "../../api/team/get-assistant-release.fixture";
import { useGetAssistantRelease } from "./use-get-assistant-release";
describe("useGetAssistantRelease", () => {
  describeHookContract({
    kind: "query",
    hook: useGetAssistantRelease,
    operationId: "getQuillsAssistantRelease",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", releaseId: "release-id_test_1" },
    },
    response: getAssistantReleaseFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
