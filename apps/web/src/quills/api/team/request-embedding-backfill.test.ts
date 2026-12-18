import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { requestEmbeddingBackfill } from "./request-embedding-backfill";
import { requestEmbeddingBackfillFixture } from "./request-embedding-backfill.fixture";
describe("requestEmbeddingBackfill", () => {
  describeOperationContract({
    operationId: "requestQuillsEmbeddingBackfill",
    operation: requestEmbeddingBackfill,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: requestEmbeddingBackfillFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/embeddings/backfill",
    statuses: [401, 403, 409, 429],
  });
});
