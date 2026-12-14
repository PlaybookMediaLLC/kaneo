import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { runAssistantEvalFixture } from "../../api/team/run-assistant-eval.fixture";
import { useRunAssistantEval } from "./use-run-assistant-eval";
describe("useRunAssistantEval", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRunAssistantEval,
    operationId: "runQuillsAssistantEval",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { channel: "all" },
    },
    response: runAssistantEvalFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listAssistantEvalRuns",
      ),
    ],
  });
});
