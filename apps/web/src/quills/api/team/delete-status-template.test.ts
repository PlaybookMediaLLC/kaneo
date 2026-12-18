import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteStatusTemplate } from "./delete-status-template";
import { deleteStatusTemplateFixture } from "./delete-status-template.fixture";
describe("deleteStatusTemplate", () => {
  describeOperationContract({
    operationId: "deleteQuillsStatusTemplate",
    operation: deleteStatusTemplate,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        templateId: "template-id_test_1",
      },
    },
    response: deleteStatusTemplateFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/status/templates/template-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
