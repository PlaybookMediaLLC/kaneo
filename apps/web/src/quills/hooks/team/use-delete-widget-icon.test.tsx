import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteWidgetIconFixture } from "../../api/team/delete-widget-icon.fixture";
import { useDeleteWidgetIcon } from "./use-delete-widget-icon";
describe("useDeleteWidgetIcon", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteWidgetIcon,
    operationId: "deleteQuillsWidgetIcon",
    request: { param: { workspaceId: "workspace_test_1" } },
    response: deleteWidgetIconFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getWidgetSettings",
      ),
    ],
  });
});
