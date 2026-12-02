import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getProjectStatusMapFixture } from "../../api/team/get-project-status-map.fixture";
import { useGetProjectStatusMap } from "./use-get-project-status-map";
describe("useGetProjectStatusMap", () => {
  describeHookContract({
    kind: "query",
    hook: useGetProjectStatusMap,
    operationId: "getQuillsProjectStatusMap",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        projectId: "project-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", projectId: "project-id_test_1" },
    },
    response: getProjectStatusMapFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
