import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { saveWidgetIconKeyFixture } from "../../api/team/save-widget-icon-key.fixture";
import { useSaveWidgetIconKey } from "./use-save-widget-icon-key";
describe("useSaveWidgetIconKey", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSaveWidgetIconKey,
    operationId: "saveQuillsWidgetIconKey",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { key: "value", contentType: "value", size: 0 },
    },
    response: saveWidgetIconKeyFixture.ok(),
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
