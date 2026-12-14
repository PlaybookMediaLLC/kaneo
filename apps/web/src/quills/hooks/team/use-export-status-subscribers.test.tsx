import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { exportStatusSubscribersFixture } from "../../api/team/export-status-subscribers.fixture";
import { useExportStatusSubscribers } from "./use-export-status-subscribers";
describe("useExportStatusSubscribers", () => {
  describeHookContract({
    kind: "query",
    hook: useExportStatusSubscribers,
    operationId: "exportQuillsStatusSubscribers",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: exportStatusSubscribersFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
