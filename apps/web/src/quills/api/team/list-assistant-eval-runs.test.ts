import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listAssistantEvalRuns } from "./list-assistant-eval-runs";
import { listAssistantEvalRunsFixture } from "./list-assistant-eval-runs.fixture";
describe("listAssistantEvalRuns", () => {
  describeOperationContract({
    operationId: "listQuillsAssistantEvalRuns",
    operation: listAssistantEvalRuns,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listAssistantEvalRunsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/eval-runs",
    statuses: [401, 403, 429],
  });
});
