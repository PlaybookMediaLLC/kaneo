import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { rollbackAssistantReleaseFixture } from "../../api/team/rollback-assistant-release.fixture";
import { useRollbackAssistantRelease } from "./use-rollback-assistant-release";
describe("useRollbackAssistantRelease", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRollbackAssistantRelease,
    operationId: "rollbackQuillsAssistantRelease",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
      json: {},
    },
    response: rollbackAssistantReleaseFixture.ok(),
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
