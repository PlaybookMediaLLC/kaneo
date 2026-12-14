import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createStatusTemplateFixture } from "../../api/team/create-status-template.fixture";
import { useCreateStatusTemplate } from "./use-create-status-template";
describe("useCreateStatusTemplate", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateStatusTemplate,
    operationId: "createQuillsStatusTemplate",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", title: "value", body: "value" },
    },
    response: createStatusTemplateFixture.ok(),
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
