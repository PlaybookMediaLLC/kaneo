import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { runAssistantEval } from "./run-assistant-eval";
import { runAssistantEvalFixture } from "./run-assistant-eval.fixture";
describe("runAssistantEval", () => {
  describeOperationContract({
    operationId: "runQuillsAssistantEval",
    operation: runAssistantEval,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { channel: "all" },
    },
    response: runAssistantEvalFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/eval-runs",
    statuses: [401, 403, 429],
  });
});
