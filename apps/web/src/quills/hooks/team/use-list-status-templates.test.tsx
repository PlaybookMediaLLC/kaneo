import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listStatusTemplatesFixture } from "../../api/team/list-status-templates.fixture";
import { useListStatusTemplates } from "./use-list-status-templates";
describe("useListStatusTemplates", () => {
  describeHookContract({
    kind: "query",
    hook: useListStatusTemplates,
    operationId: "listQuillsStatusTemplates",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listStatusTemplatesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
