import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateSegmentFixture } from "../../api/team/update-segment.fixture";
import { useUpdateSegment } from "./use-update-segment";
describe("useUpdateSegment", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateSegment,
    operationId: "updateQuillsSegment",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        segmentId: "segment_test_1",
      },
      json: { evaluationInterval: "15m" },
    },
    response: updateSegmentFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listSegments",
      ),
    ],
  });
});
