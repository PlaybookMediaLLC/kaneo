import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { promoteAssistantReleaseFixture } from "../../api/team/promote-assistant-release.fixture";
import { usePromoteAssistantRelease } from "./use-promote-assistant-release";
describe("usePromoteAssistantRelease", () => {
  describeHookContract({
    kind: "mutation",
    hook: usePromoteAssistantRelease,
    operationId: "promoteQuillsAssistantRelease",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
      json: { targetStatus: "canary" },
    },
    response: promoteAssistantReleaseFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listAssistantReleases",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getAssistantRelease",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "diffAssistantRelease",
      ),
    ],
  });
});
