import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listQaEvaluations } from "./list-qa-evaluations";
import { listQaEvaluationsFixture } from "./list-qa-evaluations.fixture";
describe("listQaEvaluations", () => {
  describeOperationContract({
    operationId: "listQuillsQaEvaluations",
    operation: listQaEvaluations,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listQaEvaluationsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/qa/evaluations",
    statuses: [401, 403, 429],
  });
});
