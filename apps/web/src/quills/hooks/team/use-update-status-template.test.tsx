import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateStatusTemplateFixture } from "../../api/team/update-status-template.fixture";
import { useUpdateStatusTemplate } from "./use-update-status-template";
describe("useUpdateStatusTemplate", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateStatusTemplate,
    operationId: "updateQuillsStatusTemplate",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        templateId: "template-id_test_1",
      },
      json: {},
    },
    response: updateStatusTemplateFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listStatusTemplates",
      ),
    ],
  });
});
