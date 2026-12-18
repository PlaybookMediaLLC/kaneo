import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listHelpCenterReviewQueue } from "./list-help-center-review-queue";
import { listHelpCenterReviewQueueFixture } from "./list-help-center-review-queue.fixture";
describe("listHelpCenterReviewQueue", () => {
  describeOperationContract({
    operationId: "listQuillsHelpCenterReviewQueue",
    operation: listHelpCenterReviewQueue,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listHelpCenterReviewQueueFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/review-queue",
    statuses: [401, 403, 429],
  });
});
