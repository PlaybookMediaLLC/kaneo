import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listHelpCenterReviewQueueFixture } from "../../api/team/list-help-center-review-queue.fixture";
import { useListHelpCenterReviewQueue } from "./use-list-help-center-review-queue";
describe("useListHelpCenterReviewQueue", () => {
  describeHookContract({
    kind: "query",
    hook: useListHelpCenterReviewQueue,
    operationId: "listQuillsHelpCenterReviewQueue",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listHelpCenterReviewQueueFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
