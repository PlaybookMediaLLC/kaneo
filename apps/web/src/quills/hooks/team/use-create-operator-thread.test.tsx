import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createOperatorThreadFixture } from "../../api/team/create-operator-thread.fixture";
import { useCreateOperatorThread } from "./use-create-operator-thread";
describe("useCreateOperatorThread", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateOperatorThread,
    operationId: "createQuillsOperatorThread",
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: createOperatorThreadFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listOperatorThreads",
      ),
    ],
  });
});
