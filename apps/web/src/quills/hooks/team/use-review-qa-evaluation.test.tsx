import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { reviewQaEvaluationFixture } from "../../api/team/review-qa-evaluation.fixture";
import { useReviewQaEvaluation } from "./use-review-qa-evaluation";
describe("useReviewQaEvaluation", () => {
  describeHookContract({
    kind: "mutation",
    hook: useReviewQaEvaluation,
    operationId: "reviewQuillsQaEvaluation",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        evaluationId: "evaluation-id_test_1",
      },
      json: { reviewStatus: "reviewed" },
    },
    response: reviewQaEvaluationFixture.ok(),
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
