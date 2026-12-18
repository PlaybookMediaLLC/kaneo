import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listOperatorThreads } from "./list-operator-threads";
import { listOperatorThreadsFixture } from "./list-operator-threads.fixture";
describe("listOperatorThreads", () => {
  describeOperationContract({
    operationId: "listQuillsOperatorThreads",
    operation: listOperatorThreads,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listOperatorThreadsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/operator/threads",
    statuses: [401, 403, 429],
  });
});
