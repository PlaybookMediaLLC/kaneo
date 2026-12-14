import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getOperatorThreadFixture } from "../../api/team/get-operator-thread.fixture";
import { useGetOperatorThread } from "./use-get-operator-thread";
describe("useGetOperatorThread", () => {
  describeHookContract({
    kind: "query",
    hook: useGetOperatorThread,
    operationId: "getQuillsOperatorThread",
    request: {
      param: { workspaceId: "workspace_test_1", threadId: "thread-id_test_1" },
    },
    emptyRequest: { param: { workspaceId: "", threadId: "thread-id_test_1" } },
    response: getOperatorThreadFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
