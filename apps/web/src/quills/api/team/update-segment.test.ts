import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateSegment } from "./update-segment";
import { updateSegmentFixture } from "./update-segment.fixture";
describe("updateSegment", () => {
  describeOperationContract({
    operationId: "updateQuillsSegment",
    operation: updateSegment,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        segmentId: "segment_test_1",
      },
      json: { evaluationInterval: "15m" },
    },
    response: updateSegmentFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/segments/segment_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
