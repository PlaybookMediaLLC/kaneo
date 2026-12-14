import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { runAssistantReleaseEval } from "./run-assistant-release-eval";
import { runAssistantReleaseEvalFixture } from "./run-assistant-release-eval.fixture";
describe("runAssistantReleaseEval", () => {
  describeOperationContract({
    operationId: "runQuillsAssistantReleaseEval",
    operation: runAssistantReleaseEval,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
    },
    response: runAssistantReleaseEvalFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/releases/release-id_test_1/eval",
    statuses: [401, 403, 404, 429],
  });
});
