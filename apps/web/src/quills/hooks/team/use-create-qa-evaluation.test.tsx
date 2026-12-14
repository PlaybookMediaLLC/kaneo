import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createQaEvaluationFixture } from "../../api/team/create-qa-evaluation.fixture";
import { useCreateQaEvaluation } from "./use-create-qa-evaluation";
describe("useCreateQaEvaluation", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateQaEvaluation,
    operationId: "createQuillsQaEvaluation",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        conversationId: "conversation_id_test_1",
        scorecardId: "scorecard_id_test_1",
        scores: [],
      },
    },
    response: createQaEvaluationFixture.ok(),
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
    ],
  });
});
