import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createOperatorThread } from "./create-operator-thread";
import { createOperatorThreadFixture } from "./create-operator-thread.fixture";
describe("createOperatorThread", () => {
  describeOperationContract({
    operationId: "createQuillsOperatorThread",
    operation: createOperatorThread,
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: createOperatorThreadFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/operator/threads",
    statuses: [401, 403, 429],
  });
});
