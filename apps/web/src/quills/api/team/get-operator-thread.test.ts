import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getOperatorThread } from "./get-operator-thread";
import { getOperatorThreadFixture } from "./get-operator-thread.fixture";
describe("getOperatorThread", () => {
  describeOperationContract({
    operationId: "getQuillsOperatorThread",
    operation: getOperatorThread,
    request: {
      param: { workspaceId: "workspace_test_1", threadId: "thread-id_test_1" },
    },
    response: getOperatorThreadFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/operator/threads/thread-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
