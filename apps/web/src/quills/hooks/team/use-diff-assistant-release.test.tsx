import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { diffAssistantReleaseFixture } from "../../api/team/diff-assistant-release.fixture";
import { useDiffAssistantRelease } from "./use-diff-assistant-release";
describe("useDiffAssistantRelease", () => {
  describeHookContract({
    kind: "query",
    hook: useDiffAssistantRelease,
    operationId: "diffQuillsAssistantRelease",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", releaseId: "release-id_test_1" },
    },
    response: diffAssistantReleaseFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
