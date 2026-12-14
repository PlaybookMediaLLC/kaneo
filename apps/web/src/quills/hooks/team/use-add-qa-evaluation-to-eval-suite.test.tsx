import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { addQaEvaluationToEvalSuiteFixture } from "../../api/team/add-qa-evaluation-to-eval-suite.fixture";
import { useAddQaEvaluationToEvalSuite } from "./use-add-qa-evaluation-to-eval-suite";
describe("useAddQaEvaluationToEvalSuite", () => {
  describeHookContract({
    kind: "mutation",
    hook: useAddQaEvaluationToEvalSuite,
    operationId: "addQuillsQaEvaluationToEvalSuite",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        evaluationId: "evaluation-id_test_1",
      },
      json: {},
    },
    response: addQaEvaluationToEvalSuiteFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listQaEvaluations",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getQaMetrics",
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
