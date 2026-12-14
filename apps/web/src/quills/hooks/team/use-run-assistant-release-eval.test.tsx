import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { runAssistantReleaseEvalFixture } from "../../api/team/run-assistant-release-eval.fixture";
import { useRunAssistantReleaseEval } from "./use-run-assistant-release-eval";
describe("useRunAssistantReleaseEval", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRunAssistantReleaseEval,
    operationId: "runQuillsAssistantReleaseEval",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
    },
    response: runAssistantReleaseEvalFixture.ok(),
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
        "listAssistantEvalRuns",
      ),
    ],
  });
});
