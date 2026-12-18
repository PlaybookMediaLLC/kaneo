import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteStatusTemplateFixture } from "../../api/team/delete-status-template.fixture";
import { useDeleteStatusTemplate } from "./use-delete-status-template";
describe("useDeleteStatusTemplate", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteStatusTemplate,
    operationId: "deleteQuillsStatusTemplate",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        templateId: "template-id_test_1",
      },
    },
    response: deleteStatusTemplateFixture.ok(),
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
