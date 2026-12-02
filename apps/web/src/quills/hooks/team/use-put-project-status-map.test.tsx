import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { putProjectStatusMapFixture } from "../../api/team/put-project-status-map.fixture";
import { usePutProjectStatusMap } from "./use-put-project-status-map";
describe("usePutProjectStatusMap", () => {
  describeHookContract({
    kind: "mutation",
    hook: usePutProjectStatusMap,
    operationId: "putQuillsProjectStatusMap",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        projectId: "project-id_test_1",
      },
      json: { mappings: [] },
    },
    response: putProjectStatusMapFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getProjectStatusMap",
      ),
    ],
  });
});
