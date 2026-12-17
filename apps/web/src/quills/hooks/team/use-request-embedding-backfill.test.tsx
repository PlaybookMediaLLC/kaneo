import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { requestEmbeddingBackfillFixture } from "../../api/team/request-embedding-backfill.fixture";
import { useRequestEmbeddingBackfill } from "./use-request-embedding-backfill";
describe("useRequestEmbeddingBackfill", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRequestEmbeddingBackfill,
    operationId: "requestQuillsEmbeddingBackfill",
    request: { param: { workspaceId: "workspace_test_1" } },
    response: requestEmbeddingBackfillFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getAssistantSettings",
      ),
    ],
  });
});
