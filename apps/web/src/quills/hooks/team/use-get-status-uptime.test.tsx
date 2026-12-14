import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getStatusUptimeFixture } from "../../api/team/get-status-uptime.fixture";
import { useGetStatusUptime } from "./use-get-status-uptime";
describe("useGetStatusUptime", () => {
  describeHookContract({
    kind: "query",
    hook: useGetStatusUptime,
    operationId: "getQuillsStatusUptime",
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: { componentIds: "value" },
    },
    emptyRequest: {
      param: { workspaceId: "" },
      query: { componentIds: "value" },
    },
    response: getStatusUptimeFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
